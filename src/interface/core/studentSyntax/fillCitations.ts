import { groupMembers, reasonDef } from "checker/grammar/catalog";
import {
  parseStatementText,
  reasonText,
  stmtText,
} from "checker/grammar/syntax";
import { stmtOf } from "checker/verified/presentationAdapter";
import { VerifiedCheckReport } from "checker/verified/presentationTypes";
import { CheckerSession } from "checker/verified/session";
import { cachedMatches, placeholder } from "../diagnosis/criteria";
import { setStepPart } from "../stepSource";
import { reasonOption } from "./reasonOptions";

export const UNFILLED = "0";

const MAX_TRIES = 400;

const arity = (name: string): number =>
  reasonDef(name)?.dependencies.length ?? 0;

export const unfilledReason = (name: string): string =>
  placeholder(name, arity(name), UNFILLED);

const choices = (lists: number[][], limit: number): number[][] => {
  let out: number[][] = [[]];
  for (const list of lists) {
    out = out.flatMap((rest) => list.map((n) => [...rest, n]));
    if (out.length > limit) out = out.slice(0, limit);
  }
  return out;
};

type Earlier = { number: number; conclusion: string };

const readings = (
  session: CheckerSession,
  position: number,
  name: string,
  conclusion: string,
  earlier: Earlier[],
): number[][][] => {
  const templates = session.needs(
    position,
    placeholder(name, arity(name)),
    conclusion,
  );
  if (templates) {
    const matches = cachedMatches(session);
    return templates.map((t) =>
      t.slots.map((slot) =>
        earlier
          .filter((e) =>
            slot.statements.some((expected) =>
              matches(slot.matcher, expected, e.conclusion),
            ),
          )
          .map((e) => e.number),
      ),
    );
  }
  return [
    (reasonDef(name)?.dependencies ?? []).map((dependency) => {
      const kinds = groupMembers(dependency);
      return earlier
        .filter((e) =>
          kinds.includes(parseStatementText(e.conclusion)?.function ?? ""),
        )
        .map((e) => e.number);
    }),
  ];
};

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
    return { reason: unfilledReason("given"), accepted: false };
  }

  const earlier: Earlier[] = report.steps
    .filter((s) => s.number < position && s.status === "accepted")
    .flatMap((s) =>
      s.conclusion ? [{ number: s.number, conclusion: s.conclusion }] : [],
    );

  let best: { reason: string; filled: number } | undefined;
  for (const candidate of names) {
    if (arity(candidate) === 0) {
      const reason = placeholder(candidate, 0);
      if (accepts(reason)) return { reason, accepted: true };
      best ??= { reason, filled: -1 };
      continue;
    }
    for (const candidates of readings(
      session,
      position,
      candidate,
      conclusion,
      earlier,
    )) {
      for (const cited of choices(candidates, MAX_TRIES)) {
        const reason = reasonText({
          function: candidate,
          arguments: cited.map(String),
        });
        if (accepts(reason)) return { reason, accepted: true };
      }
      const filled = candidates.filter((c) => c.length).length;
      if (!best || filled > best.filled) {
        best = {
          filled,
          reason: reasonText({
            function: candidate,
            arguments: candidates.map((c) =>
              c.length ? String(c[0]) : UNFILLED,
            ),
          }),
        };
      }
    }
  }
  return { reason: best?.reason ?? unfilledReason(name), accepted: false };
};

const isUnfilled = (name: string, citations: string[]): boolean =>
  citations.length !== arity(name) || citations.includes(UNFILLED);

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
    if (!name || !shown.conclusion || !reasonDef(name)) continue;
    const conclusion = stmtText(stmtOf(shown.conclusion));
    const citations = shown.reason?.arguments ?? [];
    const unfilled = isUnfilled(name, citations);
    if (step.status === "incomplete" && !unfilled) continue;
    const found = fillReason(session, report, step.number, name, conclusion);
    if (!found || (!unfilled && !found.accepted)) continue;
    if (found.reason === reasonText({ function: name, arguments: citations }))
      continue;
    filled = setStepPart(filled, String(step.number), "reason", found.reason);
  }
  return filled;
};
