/**
 * How the statement field reads what a student types: each object ("tri
 * ABC", "M", "AB") is one token, and the words between objects stay words.
 * The field rewrites each finished object to its symbol form ("△ABC") and
 * colours each token; this module finds the tokens and does the rewriting.
 * Which words name objects is in `patterns.ts` (`OBJECT_WORDS`,
 * `OBJECT_SYMBOLS`, `BARE_OBJECTS`).
 */
import { ParseObj } from "geometry-object";
import {
  BARE_OBJECTS,
  OBJECT_SYMBOLS,
  OBJECT_WORDS,
  STMT_PATTERNS,
  WORDS,
} from "./patterns";
import { objectWords, POINT_COUNTS } from "./stmtWords";

type Span = { start: number; end: number; source: string };

/** One piece of a statement, where it sits in the text. */
export type FieldToken = Span &
  (
    | { kind: "object"; object: ParseObj }
    /** Written as an object but does not read, such as "tri AB". */
    | { kind: "badObject" }
    | { kind: "word" }
  );

/** The object kind each word or symbol names, lower case. */
const KIND_OF_WORD = new Map<string, ParseObj["type"]>(
  Object.entries(OBJECT_WORDS).flatMap(([kind, words]) =>
    [...words, OBJECT_SYMBOLS[kind]]
      .filter(Boolean)
      .map((w) => [w.toLowerCase(), kind as ParseObj["type"]] as const),
  ),
);

/**
 * Every lower-case word the statement patterns use ("is", "a", "right",
 * "and", "midpoint", ...).  Such a word after an object word is read as a
 * word, not as points: "is a right angle", not angle RIGHT.
 */
const STATEMENT_WORDS = new Set(
  [
    ...Object.values(WORDS).flat(),
    ...Object.values(OBJECT_WORDS).flat(),
    ...STMT_PATTERNS.flatMap((entry) =>
      entry.patterns.map((pattern) => pattern.replace(/\{\d+\}|\[\w+\]/g, " ")),
    ),
  ]
    .flatMap((phrase) => phrase.toLowerCase().split(/\s+/))
    .filter(Boolean),
);

const isSymbol = (word: string) => !/^[a-z]/i.test(word);

/** An object of `kind` with `letters`, or a bad object if they do not fit. */
const objectToken = (
  kind: ParseObj["type"],
  letters: string,
  span: Span,
): FieldToken =>
  letters.length === POINT_COUNTS[kind]
    ? {
        ...span,
        kind: "object",
        object: { type: kind, v: letters.toUpperCase() },
      }
    : { ...span, kind: "badObject" };

/**
 * The object one word names by itself: capitals alone ("AB"), a word joined
 * to its points ("t_ABC"), or a symbol before them ("△ABC").
 */
const wholeWordObject = (word: Span): FieldToken | undefined => {
  const text = word.source;
  if (/^[A-Z]+$/.test(text)) {
    const kind = BARE_OBJECTS[text.length] as ParseObj["type"] | undefined;
    return kind
      ? objectToken(kind, text, word)
      : { ...word, kind: "badObject" };
  }
  const joined = text.match(/^([a-z]+)_([a-z]+)$/i);
  const kind = joined && KIND_OF_WORD.get(joined[1].toLowerCase());
  if (joined && kind) return objectToken(kind, joined[2], word);
  for (const [name, symbolKind] of KIND_OF_WORD) {
    if (!isSymbol(name) || !text.startsWith(name)) continue;
    const letters = text.slice(name.length);
    if (/^[a-z]+$/i.test(letters))
      return objectToken(symbolKind, letters, word);
  }
  return undefined;
};

/**
 * The object an object word and the word after it name ("tri ABC", "a cam"),
 * or undefined if they are just words ("a right", "angle bisector").  Points
 * after the word must be capitals, or as many letters as the kind takes and
 * not a word the statement patterns use.
 */
const pairObject = (
  word: Span,
  next: Span,
  source: string,
): FieldToken | undefined => {
  const kind = KIND_OF_WORD.get(word.source.toLowerCase());
  if (!kind || !/^[a-z]+$/i.test(next.source)) return undefined;
  const capitals = /^[A-Z]+$/.test(next.source);
  const fits =
    next.source.length === POINT_COUNTS[kind] &&
    !STATEMENT_WORDS.has(next.source.toLowerCase());
  if (!capitals && !fits) return undefined;
  return objectToken(kind, next.source, {
    start: word.start,
    end: next.end,
    source: source.slice(word.start, next.end),
  });
};

/** Every token of `text`, in order. */
export const scanTokens = (text: string): FieldToken[] => {
  const words: Span[] = [...text.matchAll(/\S+/g)].map((m) => ({
    start: m.index!,
    end: m.index! + m[0].length,
    source: m[0],
  }));
  const tokens: FieldToken[] = [];
  for (let i = 0; i < words.length; i++) {
    const pair = words[i + 1] && pairObject(words[i], words[i + 1], text);
    if (pair) {
      tokens.push(pair);
      i += 1;
      continue;
    }
    tokens.push(wholeWordObject(words[i]) ?? { ...words[i], kind: "word" });
  }
  return tokens;
};

/** Whether the cursor at `caret` is in or right after a token: it is being typed. */
export const isTyping = (token: Span, caret: number | null): boolean =>
  caret !== null && caret >= token.start && caret <= token.end;

/** An object as the field writes it once finished: "△ABC", "AB", "M". */
export const objectSymbolText = (object: ParseObj): string =>
  (OBJECT_SYMBOLS[object.type] ?? "") + object.v;

/**
 * `text` with each finished object rewritten to its symbol form, and where
 * the cursor moves to.  The object the cursor is on is left alone unless
 * `all` (the student paused, or the field is done), so it can still be
 * typed.  Objects that do not read are never rewritten.
 */
export const formatObjects = (
  text: string,
  caret: number | null,
  all: boolean,
): { text: string; caret: number | null } => {
  let out = text;
  let at = caret;
  // From the end, so earlier positions stay put.
  for (const token of [...scanTokens(text)].reverse()) {
    if (token.kind !== "object") continue;
    if (!all && isTyping(token, caret)) continue;
    const written = objectSymbolText(token.object);
    if (written === token.source) continue;
    out = out.slice(0, token.start) + written + out.slice(token.end);
    if (at !== null && at >= token.end)
      at += written.length - (token.end - token.start);
    else if (at !== null && at > token.start) at = token.start + written.length;
  }
  return { text: out, caret: at };
};

/** The text as `readStmt` reads it, each object in its plain words. */
export const tokensText = (text: string): string =>
  scanTokens(text)
    .map((t) => (t.kind === "object" ? objectWords(t.object) : t.source))
    .join(" ");
