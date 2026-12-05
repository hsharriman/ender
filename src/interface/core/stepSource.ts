/**
 * Read and rewrite one step line of a proof's source text, so the proof rows
 * can edit a step's reason or statement in place.  Only the text changes;
 * the checker decides what the new line means.
 */
import { Stmt } from "checker/types/checkerTypes";

/** The part of a step a user edits: its reason or its statement. */
export type StepPart = "reason" | "stmt";

/** A step's reason and statement as written in the source. */
export interface StepText {
  reason: string;
  stmt: string;
}

const STEPS_HEADER = /^\s*steps:\s*$/;
const STEP_LINE = /^(\s*)\[(\d+)\](.*)$/;

interface StepLine {
  index: number;
  indent: string;
  label: string;
  text: StepText;
  comment: string;
}

/** Split a step body into reason, statement, and any trailing `//` comment. */
const splitBody = (body: string): { text: StepText; comment: string } => {
  const commentAt = body.indexOf("//");
  const code = commentAt === -1 ? body : body.slice(0, commentAt);
  const comment = commentAt === -1 ? "" : body.slice(commentAt).trim();
  const arrowAt = code.indexOf("->");
  if (arrowAt === -1) {
    return { text: { reason: code.trim(), stmt: "" }, comment };
  }
  return {
    text: {
      reason: code.slice(0, arrowAt).trim(),
      stmt: code.slice(arrowAt + 2).trim(),
    },
    comment,
  };
};

/** The source line of step `stepNumber` (written with or without leading zeros). */
const findStepLine = (
  lines: string[],
  stepNumber: string,
): StepLine | undefined => {
  const wanted = parseInt(stepNumber, 10);
  if (Number.isNaN(wanted)) return undefined;
  const start = lines.findIndex((line) => STEPS_HEADER.test(line));
  if (start === -1) return undefined;
  for (let index = start + 1; index < lines.length; index++) {
    const match = lines[index].match(STEP_LINE);
    if (!match || parseInt(match[2], 10) !== wanted) continue;
    return { index, indent: match[1], label: match[2], ...splitBody(match[3]) };
  }
  return undefined;
};

const writeStepLine = (line: StepLine): string => {
  const { reason, stmt } = line.text;
  const body = stmt ? `${reason} -> ${stmt}`.trim() : reason;
  const parts = [`[${line.label}]`, body, line.comment].filter(Boolean);
  return line.indent + parts.join(" ");
};

const replaceStepLine = (
  source: string,
  stepNumber: string,
  update: (line: StepLine) => StepLine,
): string => {
  const lines = source.split("\n");
  const line = findStepLine(lines, stepNumber);
  if (!line) return source;
  lines[line.index] = writeStepLine(update(line));
  return lines.join("\n");
};

/** Step `stepNumber`'s reason and statement, or undefined when it has no line. */
export const stepText = (
  source: string,
  stepNumber: string,
): StepText | undefined => findStepLine(source.split("\n"), stepNumber)?.text;

/** The source with one part of step `stepNumber` replaced by `text`. */
export const setStepPart = (
  source: string,
  stepNumber: string,
  part: StepPart,
  text: string,
): string =>
  replaceStepLine(source, stepNumber, (line) => ({
    ...line,
    text: { ...line.text, [part]: text.trim() },
  }));

/**
 * The source with step `stepNumber` emptied to its bare `[n]`.  The checker
 * skips an empty step as incomplete, so later steps keep their numbers.
 */
export const clearStep = (source: string, stepNumber: string): string =>
  replaceStepLine(source, stepNumber, (line) => ({
    ...line,
    text: { reason: "", stmt: "" },
    comment: "",
  }));

/** `label` renumbered to `value`, keeping its leading zeros' width. */
const relabel = (label: string, value: number): string =>
  String(value).padStart(label.length, "0");

/**
 * `reason` with each step citation `n` written as `renumber(n)`.  Only bare
 * numbers inside the parentheses are steps: premise labels such as `g_2`
 * stay as written.
 */
const renumberCitations = (
  reason: string,
  renumber: (n: number) => number,
): string =>
  reason.replace(
    /\(([^)]*)\)/g,
    (_, citations: string) =>
      `(${citations.replace(/(?<!\w)(\d+)(?!\w)/g, (cited: string) => {
        const value = parseInt(cited, 10);
        const next = renumber(value);
        return next === value ? cited : relabel(cited, next);
      })})`,
  );

/**
 * Renumber every step line after the `steps:` header at `start`, and every
 * citation of a step, with `renumber`.  Lines that keep their number and
 * citations stay exactly as written.
 */
const renumberSteps = (
  lines: string[],
  start: number,
  renumber: (n: number) => number,
) => {
  for (let index = start + 1; index < lines.length; index++) {
    const match = lines[index].match(STEP_LINE);
    if (!match) continue;
    const value = parseInt(match[2], 10);
    const { text, comment } = splitBody(match[3]);
    const label = relabel(match[2], renumber(value));
    const reason = renumberCitations(text.reason, renumber);
    if (label === match[2] && reason === text.reason) continue;
    lines[index] = writeStepLine({
      index,
      indent: match[1],
      label,
      text: { ...text, reason },
      comment,
    });
  }
};

/**
 * The source with an empty step inserted after step `stepNumber`, or before
 * the first step when `stepNumber` is "0".  Later steps, and the citations
 * of them, are renumbered so every step keeps its place.
 */
export const insertStepAfter = (source: string, stepNumber: string): string => {
  const after = parseInt(stepNumber, 10);
  if (Number.isNaN(after)) return source;
  const lines = source.split("\n");
  const start = lines.findIndex((line) => STEPS_HEADER.test(line));
  if (start === -1) return source;
  // The new line goes after step `after`, or first; its label is as wide
  // as the step it follows, or as the first step.
  let insertAt = after === 0 ? start + 1 : -1;
  let label: string | null = null;
  let indent = "";
  for (let index = start + 1; index < lines.length; index++) {
    const match = lines[index].match(STEP_LINE);
    if (!match) continue;
    const value = parseInt(match[2], 10);
    if (value === after || (after === 0 && label === null)) {
      if (value === after) insertAt = index + 1;
      label = relabel(match[2], after + 1);
      indent = match[1];
    }
  }
  if (insertAt === -1) return source;
  renumberSteps(lines, start, (n) => (n > after ? n + 1 : n));
  lines.splice(insertAt, 0, `${indent}[${label ?? "01"}]`);
  return lines.join("\n");
};

/**
 * The source with step `stepNumber` removed.  Later steps move up by one,
 * and so do their citations.  A citation of the removed step becomes `0`,
 * which no step can be, so the citing step's citations are filled in again.
 */
export const deleteStep = (source: string, stepNumber: string): string => {
  const removed = parseInt(stepNumber, 10);
  const lines = source.split("\n");
  const line = findStepLine(lines, stepNumber);
  if (!line) return source;
  const start = lines.findIndex((l) => STEPS_HEADER.test(l));
  lines.splice(line.index, 1);
  renumberSteps(lines, start, (n) =>
    n === removed ? 0 : n > removed ? n - 1 : n,
  );
  return lines.join("\n");
};

/**
 * How the proof rows edit the proof, in the student's words: each row is
 * named by its key (`s1`, `s2`, ...).  The student never sees the proof
 * grammar; the editor writes it.
 */
export interface StepEditor {
  /**
   * The row's reason title and statement in the student's words, or
   * undefined if it has no step line.
   */
  textOf: (k: string) => StepText | undefined;
  /** Use the reason named `name`; its citations are filled in after. */
  onReason: (k: string, name: string) => void;
  onStmt: (k: string, stmt: Stmt) => void;
  /** Empty one part of the step, keeping the other. */
  onClearPart: (k: string, part: StepPart) => void;
  onClear: (k: string) => void;
  /** Remove the step; later steps move up. */
  onDelete: (k: string) => void;
  /**
   * Add an empty step after row `k`, or before the first step when `k` is
   * not a step row (the givens or the goal).
   */
  onInsertAfter: (k: string) => void;
}
