/**
 * The reasons a student picks from, listed by title.  Reasons that share a
 * title (the three transitive properties, say) are one choice: which of them
 * a step uses is settled when its citations are filled in.
 */
import { REASONS } from "checker/grammar/catalog";
import { REASON_ALIASES } from "./patterns";

/** One choice in the reason list. */
export type ReasonOption = {
  title: string;
  /** The reasons with this title, in catalog order. */
  names: string[];
  /** Everything a student may type for it, lower case. */
  searchTexts: string[];
};

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[._\-()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const REASON_OPTIONS: readonly ReasonOption[] = (() => {
  const byTitle = new Map<string, ReasonOption>();
  for (const reason of REASONS) {
    const option = byTitle.get(reason.title) ?? {
      title: reason.title,
      names: [],
      searchTexts: [normalize(reason.title)],
    };
    option.names.push(reason.name);
    option.searchTexts.push(
      normalize(reason.name),
      ...(REASON_ALIASES[reason.name] ?? []).map(normalize),
    );
    byTitle.set(reason.title, option);
  }
  return [...byTitle.values()];
})();

/** The choice a reason belongs to. */
export const reasonOption = (name: string): ReasonOption | undefined =>
  REASON_OPTIONS.find((option) => option.names.includes(name));

/**
 * The choices matching what a student typed: every typed word starts a word
 * of the title, short name, or an alias.  Those that start with the whole
 * text come first.
 */
export const filterReasons = (query: string): ReasonOption[] => {
  const typed = normalize(query);
  if (!typed) return [...REASON_OPTIONS];
  const words = typed.split(" ");
  const fits = (text: string) => {
    const have = text.split(" ");
    return words.every((w) => have.some((h) => h.startsWith(w)));
  };
  const matching = REASON_OPTIONS.filter((o) => o.searchTexts.some(fits));
  const leads = (o: ReasonOption) =>
    o.searchTexts.some((t) => t.startsWith(typed)) ? 0 : 1;
  return matching.sort((a, b) => leads(a) - leads(b));
};

/** The one choice whose title or name or alias is exactly what was typed. */
export const exactReason = (query: string): ReasonOption | undefined => {
  const typed = normalize(query);
  const found = REASON_OPTIONS.filter((o) => o.searchTexts.includes(typed));
  return found.length === 1 ? found[0] : undefined;
};
