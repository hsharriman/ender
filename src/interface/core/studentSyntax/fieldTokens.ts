import { pointCount } from "checker/grammar/syntax";
import { ParseObj } from "geometry-object";
import {
  BARE_OBJECTS,
  OBJECT_SYMBOLS,
  OBJECT_WORDS,
  STMT_PATTERNS,
  withStandIns,
  WORDS,
} from "./patterns";
import { isWord, objectWords } from "./stmtWords";

type Span = { start: number; end: number; source: string };

export type FieldToken = Span &
  (
    | { kind: "object"; object: ParseObj }
    | { kind: "badObject" }
    | { kind: "word" }
  );

const KIND_OF_WORD = new Map<string, ParseObj["type"]>(
  Object.entries(OBJECT_WORDS).flatMap(([kind, words]) =>
    withStandIns([...words, OBJECT_SYMBOLS[kind]])
      .filter(Boolean)
      .map((w) => [w.toLowerCase(), kind as ParseObj["type"]] as const),
  ),
);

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

const objectToken = (
  kind: ParseObj["type"],
  letters: string,
  span: Span,
): FieldToken =>
  letters.length === pointCount(kind)
    ? {
        ...span,
        kind: "object",
        object: { type: kind, v: letters.toUpperCase() },
      }
    : { ...span, kind: "badObject" };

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
    if (isWord(name) || !text.startsWith(name)) continue;
    const letters = text.slice(name.length);
    if (/^[a-z]+$/i.test(letters))
      return objectToken(symbolKind, letters, word);
  }
  return undefined;
};

const pairObject = (
  word: Span,
  next: Span,
  source: string,
): FieldToken | undefined => {
  const kind = KIND_OF_WORD.get(word.source.toLowerCase());
  if (!kind || !/^[a-z]+$/i.test(next.source)) return undefined;
  const capitals = /^[A-Z]+$/.test(next.source);
  const fits =
    next.source.length === pointCount(kind) &&
    !STATEMENT_WORDS.has(next.source.toLowerCase());
  if (!capitals && !fits) return undefined;
  return objectToken(kind, next.source, {
    start: word.start,
    end: next.end,
    source: source.slice(word.start, next.end),
  });
};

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

export const isTyping = (token: Span, caret: number | null): boolean =>
  caret !== null && caret >= token.start && caret <= token.end;

export const objectSymbolText = (object: ParseObj): string =>
  (OBJECT_SYMBOLS[object.type] ?? "") + object.v;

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

export const tokensText = (text: string): string =>
  scanTokens(text)
    .map((t) => (t.kind === "object" ? objectWords(t.object) : t.source))
    .join(" ");
