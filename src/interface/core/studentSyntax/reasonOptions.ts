import { REASONS } from "checker/grammar/catalog";
import { REASON_ALIASES } from "./patterns";

export type ReasonOption = {
  title: string;
  names: string[];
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

export const reasonOption = (name: string): ReasonOption | undefined =>
  REASON_OPTIONS.find((option) => option.names.includes(name));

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

export const exactReason = (query: string): ReasonOption | undefined => {
  const typed = normalize(query);
  const found = REASON_OPTIONS.filter((o) => o.searchTexts.includes(typed));
  return found.length === 1 ? found[0] : undefined;
};
