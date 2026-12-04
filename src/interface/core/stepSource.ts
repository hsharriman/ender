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
  onClear: (k: string) => void;
}
