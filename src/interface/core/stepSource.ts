import { STEP_NUMBER } from "checker/grammar/syntax";
import { Stmt } from "checker/types/checkerTypes";

export type StepPart = "reason" | "stmt";

export interface StepText {
  reason: string;
  stmt: string;
}

const STEPS_HEADER = /^\s*steps:\s*$/;

interface StepLine {
  index: number;
  indent: string;
  label: string;
  text: StepText;
  comment: string;
}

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

const readStepLine = (lines: string[], index: number): StepLine | undefined => {
  const line = lines[index];
  const match = line.match(STEP_NUMBER);
  if (!match) return undefined;
  return {
    index,
    indent: line.slice(0, line.indexOf("[")),
    label: match[1],
    ...splitBody(line.slice(match[0].length)),
  };
};

const stepLines = (lines: string[]): StepLine[] => {
  const start = lines.findIndex((line) => STEPS_HEADER.test(line));
  if (start === -1) return [];
  return lines
    .map((_, index) => (index > start ? readStepLine(lines, index) : undefined))
    .filter((line): line is StepLine => line !== undefined);
};

const findStepLine = (
  lines: string[],
  stepNumber: string,
): StepLine | undefined => {
  const wanted = parseInt(stepNumber, 10);
  return stepLines(lines).find((line) => parseInt(line.label, 10) === wanted);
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

export const stepText = (
  source: string,
  stepNumber: string,
): StepText | undefined => findStepLine(source.split("\n"), stepNumber)?.text;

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

export const clearStep = (source: string, stepNumber: string): string =>
  replaceStepLine(source, stepNumber, (line) => ({
    ...line,
    text: { reason: "", stmt: "" },
    comment: "",
  }));

const relabel = (label: string, value: number): string =>
  String(value).padStart(label.length, "0");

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

const renumberSteps = (lines: string[], renumber: (n: number) => number) => {
  for (const line of stepLines(lines)) {
    const label = relabel(line.label, renumber(parseInt(line.label, 10)));
    const reason = renumberCitations(line.text.reason, renumber);
    if (label === line.label && reason === line.text.reason) continue;
    lines[line.index] = writeStepLine({
      ...line,
      label,
      text: { ...line.text, reason },
    });
  }
};

export const insertStepAfter = (source: string, stepNumber: string): string => {
  const after = parseInt(stepNumber, 10);
  if (Number.isNaN(after)) return source;
  const lines = source.split("\n");
  const steps = stepLines(lines);
  const before =
    after === 0
      ? steps[0]
      : steps.find((line) => parseInt(line.label, 10) === after);
  const start = lines.findIndex((line) => STEPS_HEADER.test(line));
  if (start === -1 || (after !== 0 && !before)) return source;
  const insertAt = after === 0 ? start + 1 : before!.index + 1;
  const label = before ? relabel(before.label, after + 1) : "01";
  renumberSteps(lines, (n) => (n > after ? n + 1 : n));
  lines.splice(insertAt, 0, `${before?.indent ?? ""}[${label}]`);
  return lines.join("\n");
};

export const deleteStep = (source: string, stepNumber: string): string => {
  const removed = parseInt(stepNumber, 10);
  const lines = source.split("\n");
  const line = findStepLine(lines, stepNumber);
  if (!line) return source;
  lines.splice(line.index, 1);
  renumberSteps(lines, (n) => (n === removed ? 0 : n > removed ? n - 1 : n));
  return lines.join("\n");
};

export interface StepEditor {
  textOf: (k: string) => StepText | undefined;
  onReason: (k: string, name: string) => void;
  onStmt: (k: string, stmt: Stmt) => void;
  onClearPart: (k: string, part: StepPart) => void;
  onClear: (k: string) => void;
  onDelete: (k: string) => void;
  onInsertAfter: (k: string) => void;
}
