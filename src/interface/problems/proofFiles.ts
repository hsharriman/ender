const ROOT = "/src/checker/proofs/";

const PROOF_URLS = import.meta.glob("/src/checker/proofs/**/*.txt", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

export const PROOF_KEYS: readonly string[] = Object.keys(PROOF_URLS)
  .map((path) => path.slice(ROOT.length))
  .sort((a, b) => a.localeCompare(b));

export const loadProof = async (key: string): Promise<string> => {
  const url = PROOF_URLS[ROOT + key];
  if (!url) throw new Error(`No proof file ${key}`);
  return (await fetch(url)).text();
};
