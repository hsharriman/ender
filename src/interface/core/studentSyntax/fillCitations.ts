/**
 * Fill in the steps a reason cites, so a student only picks a reason and
 * writes a statement.  Every judgement comes from the checker through a
 * `CheckerSession`: a citation list is used only when the checker accepts
 * the step with it.
 */
import { reasonDef } from "checker/grammar/catalog";
import { STMTS_DEFS } from "checker/grammar/defs/stmts.defs";
import { parseStatementText, reasonText } from "checker/grammar/syntax";
import { VerifiedCheckReport } from "checker/verified/presentationTypes";
import { CheckerSession, TemplateSlot } from "checker/verified/session";
import { setStepPart } from "../stepSource";
import { reasonOption } from "./reasonOptions";

/**
 * The citation written in a slot nothing earlier fills.  The checker rejects
 * a step citing it, so the step shows as wrong and its diagnosis says what
 * is missing.
 */
export const UNFILLED = "0";

/**
 * Reason `name` with every citation unfilled, as in `sas(0, 0, 0)`: how a
 * step is written when a student picks its reason or changes its statement.
 * It has all its citations, so once the step has a statement the checker
 * judges it (rejecting it until the citations are filled in) rather than
 * skipping it as unfinished, whether or not a fill is ever found.
 */
export const unfilledReason = (name: string): string =>
  reasonText({
    function: name,
    arguments: Array<string>(reasonDef(name)?.dependencies.length ?? 0).fill(
      UNFILLED,
    ),
  });

/** At most this many citation lists are put to the checker per reading. */
const MAX_TRIES = 400;

/** The statements a catalog dependency stands for: a group's members, or itself. */
const GROUPS: Record<string, { base: string; extensions: readonly string[] }> =
  STMTS_DEFS.groups;
const members = (dependency: string): string[] => {
  const group = GROUPS[dependency];
  return group ? [group.base, ...group.extensions] : [dependency];
};

/** Every way to take one item from each list, at most `limit` of them. */
const choices = (lists: number[][], limit: number): number[][] => {
  let out: number[][] = [[]];
  for (const list of lists) {
    out = out.flatMap((rest) => list.map((n) => [...rest, n]));
    if (out.length > limit) out = out.slice(0, limit);
  }
  return out;
};

type Earlier = { number: number; conclusion: string };

/** One way to cite: per slot, the earlier steps that could fill it. */
type Reading = { name: string; candidates: number[][] };

/** The readings of one reason, from its templates or, without any, its catalog entry. */
const readings = (
  session: CheckerSession,
  position: number,
  name: string,
  conclusion: string,
  earlier: Earlier[],
): Reading[] => {
  const arity = reasonDef(name)?.dependencies.length ?? 0;
  const placeholder = reasonText({
    function: name,
    arguments: Array<string>(arity).fill("1"),
  });
  const templates = session.needs(position, placeholder, conclusion);
  if (templates) {
    const fits = (slot: TemplateSlot, stated: string) =>
      slot.statements.some((expected) =>
        session.matches(slot.matcher, expected, stated),
      );
    return templates.map((t) => ({
      name,
      candidates: t.slots.map((slot) =>
        earlier.filter((e) => fits(slot, e.conclusion)).map((e) => e.number),
      ),
    }));
  }
  // A reason with a rule of its own: any earlier step of a kind its catalog
  // entry lists for the slot.
  const dependencies = reasonDef(name)?.dependencies ?? [];
  return [
    {
      name,
      candidates: dependencies.map((dependency) => {
        const kinds = members(dependency);
        return earlier
          .filter((e) =>
            kinds.includes(parseStatementText(e.conclusion)?.function ?? ""),
          )
          .map((e) => e.number);
      }),
    },
  ];
};

/**
 * The reason, with citations, that step `position` should be written with
 * to conclude `conclusion`.  `accepted` is set when the checker accepts it;
 * otherwise the citations are the best partial fill, with `UNFILLED` in the
 * slots nothing fills.  Reasons that share a title with `name` are tried
 * too, since the student picked the title.
 */
export const fillReason = (
  session: CheckerSession,
  report: VerifiedCheckReport,
  position: number,
  name: string,
  conclusion: string,
): { reason: string; accepted: boolean } | undefined => {
  if (!reasonDef(name)) return undefined;
  const names = reasonOption(name)?.names ?? [name];
  const accepts = (reason: string) =>
    session.accepts(position, reason, conclusion);

  if (names.includes("given")) {
    for (const given of report.presentation?.givens ?? []) {
      const reason = reasonText({
        function: "given",
        arguments: [given.label],
      });
      if (accepts(reason)) return { reason, accepted: true };
    }
    return {
      reason: reasonText({ function: "given", arguments: [UNFILLED] }),
      accepted: false,
    };
  }

  const earlier: Earlier[] = report.steps
    .filter((s) => s.number < position && s.status === "accepted")
    .flatMap((s) =>
      s.conclusion ? [{ number: s.number, conclusion: s.conclusion }] : [],
    );

  let best: { reason: string; filled: number } | undefined;
  for (const candidate of names) {
    const arity = reasonDef(candidate)?.dependencies.length ?? 0;
    if (arity === 0) {
      const reason = reasonText({ function: candidate, arguments: [] });
      if (accepts(reason)) return { reason, accepted: true };
      best ??= { reason, filled: -1 };
      continue;
    }
    for (const reading of readings(
      session,
      position,
      candidate,
      conclusion,
      earlier,
    )) {
      for (const cited of choices(reading.candidates, MAX_TRIES)) {
        const reason = reasonText({
          function: candidate,
          arguments: cited.map(String),
        });
        if (accepts(reason)) return { reason, accepted: true };
      }
      const filled = reading.candidates.filter((c) => c.length).length;
      if (!best || filled > best.filled) {
        best = {
          filled,
          reason: reasonText({
            function: candidate,
            arguments: reading.candidates.map((c) =>
              c.length ? String(c[0]) : UNFILLED,
            ),
          }),
        };
      }
    }
  }
  // With no template that fits, the reason cannot conclude this kind of
  // statement, and nothing is filled.
  return { reason: best?.reason ?? unfilledReason(name), accepted: false };
};

/**
 * Whether a step's citations are still to be filled in: some are unfilled,
 * or there are not as many as its reason takes (a file written by hand).
 */
const isUnfilled = (name: string, citations: string[]): boolean =>
  citations.length !== (reasonDef(name)?.dependencies.length ?? 0) ||
  citations.includes(UNFILLED);

/**
 * The source with citations filled in for every step that has a reason and
 * a statement, or the source unchanged.  Unfilled citations get the best
 * fill there is, even a partial one; citations the step already has are
 * replaced only by a list the checker accepts.
 */
export const fillSteps = (
  session: CheckerSession,
  report: VerifiedCheckReport,
  source: string,
): string => {
  const written = new Map(
    (report.presentation?.steps ?? []).map((s) => [parseInt(s.label, 10), s]),
  );
  let filled = source;
  for (const step of report.steps) {
    if (step.status === "accepted" || step.status === "blocked") continue;
    const shown = written.get(step.number);
    const name = shown?.reason?.name;
    const conclusion = shown?.conclusion
      ? `${shown.conclusion.name}(${shown.conclusion.arguments.join(",")})`
      : undefined;
    if (!name || !conclusion || !reasonDef(name)) continue;
    const citations = shown.reason?.arguments ?? [];
    const unfilled = isUnfilled(name, citations);
    // A step with all its citations that is still unfinished failed to read
    // for some other reason; leave it as written.
    if (step.status === "incomplete" && !unfilled) continue;
    const fill = fillReason(session, report, step.number, name, conclusion);
    if (!fill || (!unfilled && !fill.accepted)) continue;
    const current = reasonText({ function: name, arguments: citations });
    if (fill.reason === current) continue;
    filled = setStepPart(filled, String(step.number), "reason", fill.reason);
  }
  return filled;
};
