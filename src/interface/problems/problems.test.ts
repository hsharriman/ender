import { existsSync } from "fs";
import { join } from "path";
import { PROBLEMS } from "./problems";

test("every problem opens a proof file that exists, under a unique id", () => {
  for (const problem of PROBLEMS) {
    expect(
      existsSync(join(__dirname, "../../checker/proofs", problem.proof)),
    ).toBe(true);
  }
  const ids = PROBLEMS.map((p) => p.id);
  expect(new Set(ids).size).toBe(ids.length);
});
