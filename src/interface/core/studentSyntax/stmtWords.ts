import { statementDef } from "checker/grammar/catalog";
import { pointCount, sameObject } from "checker/grammar/syntax";
import { Stmt } from "checker/types/checkerTypes";
import { Obj, ParseObj } from "geometry-object";
import {
  OBJECT_WORDS,
  STMT_PATTERNS,
  StmtPattern,
  withStandIns,
  WORDS,
} from "./patterns";

const PARAMETER_KINDS: Record<string, ParseObj["type"]> = {
  Point: Obj.Point,
  Segment: Obj.Segment,
  Angle: Obj.Angle,
  Triangle: Obj.Triangle,
  Quadrilateral: Obj.Quadrilateral,
  Circle: Obj.Circle,
  Arc: Obj.Arc,
};

const parameterKinds = (stmt: string): ParseObj["type"][] | undefined => {
  const kinds = (statementDef(stmt)?.parameters ?? []).map(
    (p) => PARAMETER_KINDS[p.split(" ")[0]],
  );
  return kinds.length && kinds.every(Boolean) ? kinds : undefined;
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

const phrase = (text: string) => escape(text).replace(/\s+/g, "\\s+");

const oneOf = (phrases: readonly string[]) =>
  `(?:${[...phrases]
    .sort((a, b) => b.length - a.length)
    .map(phrase)
    .join("|")})`;

export const isWord = (text: string) => /^[a-z]/i.test(text);

const objectPattern = (kind: ParseObj["type"]): string => {
  const words = withStandIns(OBJECT_WORDS[kind] ?? []);
  const letters = `([A-Za-z]{${pointCount(kind)}})`;
  const named = [
    ...words.filter(isWord).map((w) => `${phrase(w)}(?:\\s+|_)`),
    ...words.filter((w) => !isWord(w)).map((w) => `${phrase(w)}\\s*`),
  ].join("|");
  const prefix = `(?:${named})`;
  return kind === Obj.Point
    ? `(?:${prefix})?\\b${letters}\\b`
    : `${prefix}${letters}\\b`;
};

type Token =
  | { kind: "slot"; index: number }
  | { kind: "words"; name: keyof typeof WORDS }
  | { kind: "text"; text: string };

const tokens = (pattern: string): Token[] =>
  pattern
    .split(/\s+/)
    .filter(Boolean)
    .map((part): Token => {
      const slot = part.match(/^\{(\d+)\}$/);
      if (slot) return { kind: "slot", index: Number(slot[1]) - 1 };
      const words = part.match(/^\[(\w+)\]$/);
      if (words && words[1] in WORDS)
        return { kind: "words", name: words[1] as keyof typeof WORDS };
      return { kind: "text", text: part };
    });

type Reader = {
  entry: StmtPattern;
  kinds: ParseObj["type"][];
  regex: RegExp;
  slots: number[];
};

const reader = (
  entry: StmtPattern,
  pattern: string,
  kinds: ParseObj["type"][],
): Reader => {
  const slots: number[] = [];
  const parts = tokens(pattern).map((token) => {
    if (token.kind === "slot") {
      slots.push(token.index);
      return objectPattern(kinds[token.index]);
    }
    if (token.kind === "words") return oneOf(withStandIns(WORDS[token.name]));
    return phrase(token.text);
  });
  return {
    entry,
    kinds,
    slots,
    regex: new RegExp(`^\\s*${parts.join("\\s*")}\\s*$`, "i"),
  };
};

const READERS: Reader[] = STMT_PATTERNS.flatMap((entry) => {
  const kinds = parameterKinds(entry.stmt);
  if (!kinds) return [];
  return entry.patterns.map((pattern) => reader(entry, pattern, kinds));
});

export const readStmt = (text: string): Stmt | undefined => {
  for (const { entry, kinds, regex, slots } of READERS) {
    const match = text.match(regex);
    if (!match) continue;
    const objects: ParseObj[] = [];
    slots.forEach((index, i) => {
      objects[index] = { type: kinds[index], v: match[i + 1].toUpperCase() };
    });
    if (objects.length !== kinds.length || objects.some((o) => !o)) continue;
    if (entry.sameObjects && !objects.every((o) => sameObject(o, objects[0])))
      continue;
    return { function: entry.stmt, arguments: objects };
  }
  return undefined;
};

export const objectWords = (object: ParseObj): string =>
  object.type === Obj.Point
    ? object.v
    : `${OBJECT_WORDS[object.type]?.[0] ?? ""} ${object.v}`.trim();

export const stmtWords = (stmt: Stmt): string | undefined => {
  const entry = STMT_PATTERNS.find(
    (e) =>
      e.stmt === stmt.function &&
      parameterKinds(e.stmt)?.length === stmt.arguments.length,
  );
  if (!entry) return undefined;
  return tokens(entry.patterns[0])
    .map((token) => {
      if (token.kind === "slot")
        return objectWords(stmt.arguments[token.index]);
      if (token.kind === "words") return WORDS[token.name][0];
      return token.text;
    })
    .filter(Boolean)
    .join(" ");
};
