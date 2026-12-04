import { readFileSync } from "fs";
import { join } from "path";
import { stmtText } from "checker/grammar/syntax";
import {
  checkVerifiedReportNode,
  openCheckerSessionNode,
} from "checker/verified/nodeWasmLoader";
import { REASONS } from "checker/grammar/catalog";
import { fillSteps, unfilledReason } from "./fillCitations";
import { formatObjects, scanTokens, tokensText } from "./fieldTokens";
import { STMT_PATTERNS } from "./patterns";
import { exactReason, filterReasons } from "./reasonOptions";
import { readStmt, stmtWords } from "./stmtWords";

const read = (text: string) => {
  const stmt = readStmt(text);
  return stmt && stmtText(stmt);
};

describe("readStmt", () => {
  test.each([
    ["tri ABC cong tri DEF", "con_tri(t_ABC,t_DEF)"],
    ["triangle abc is congruent to triangle def", "con_tri(t_ABC,t_DEF)"],
    ["t ABC = t DEF", "con_tri(t_ABC,t_DEF)"],
    ["△ABC ≅ △DEF", "con_tri(t_ABC,t_DEF)"],
    ["t_ABC con t_DEF", "con_tri(t_ABC,t_DEF)"],
    ["seg AB = seg CD", "con_seg(AB,CD)"],
    ["seg AB congruent seg BA", "ref_seg(AB,BA)"],
    ["angle ABC = angle DEF", "con_ang(a_ABC,a_DEF)"],
    ["right angle ABC = right angle DEF", "con_right(a_ABC,a_DEF)"],
    ["angle ABC is a right angle", "right(a_ABC)"],
    ["seg AB || seg CD", "para(AB,CD)"],
    ["seg AB perp seg CD at E", "perp(AB,CD,E)"],
    ["M is the midpoint of seg AB", "midpt(AB,M)"],
    ["seg BD bisects angle ABC", "ang_bisect(a_ABC,BD)"],
    ["tri ABC is isosceles", "isosceles(t_ABC)"],
    ["quad ABCD is a parallelogram", "parallelogram(q_ABCD)"],
    ["angle ABC and angle CBD are supplementary", "supplementary(a_ABC,a_CBD)"],
    ["tri ABC ~ tri DEF", "sim_tri(t_ABC,t_DEF)"],
  ])("%s", (text, expected) => {
    expect(read(text)).toBe(expected);
  });

  test("does not read what no pattern names", () => {
    expect(read("ABC = DEF")).toBeUndefined();
    expect(read("angle AB = angle CD")).toBeUndefined();
    expect(read("tri ABC banana tri DEF")).toBeUndefined();
  });

  test("writes back every pattern's statement so it reads the same", () => {
    for (const text of [
      "tri ABC = tri DEF",
      "seg AB = seg AB",
      "M is the midpoint of seg AB",
      "right angle ABC = right angle DEF",
      "quad ABCD is a rhombus",
    ]) {
      const stmt = readStmt(text)!;
      expect(readStmt(stmtWords(stmt)!)).toEqual(stmt);
    }
  });

  test("every pattern entry names a statement with object parameters", () => {
    for (const entry of STMT_PATTERNS) {
      expect(
        stmtWords({ function: entry.stmt, arguments: [] }),
      ).toBeUndefined();
    }
  });
});

describe("reason options", () => {
  test("filters by title, short name, and alias", () => {
    expect(filterReasons("sas")[0].names).toContain("sas");
    expect(filterReasons("side angle side")[0].names).toContain("sas");
    expect(filterReasons("angle bisect").map((o) => o.title)).toContain(
      "Def. Angle Bisector",
    );
    expect(exactReason("cpctc")?.title).toBe("CPCTC");
  });

  test("lists reasons sharing a title once", () => {
    const transitive = filterReasons("transitive property of congruence");
    expect(transitive).toHaveLength(1);
    expect(transitive[0].names).toEqual(
      expect.arrayContaining(["con_seg_transitive", "con_ang_transitive"]),
    );
  });
});

describe("fillSteps", () => {
  const tutorial = readFileSync(
    join(__dirname, "../../../checker/proofs/examples/tutorial.txt"),
    "utf8",
  );
  const fillOnce = async (source: string) => {
    const report = await checkVerifiedReportNode(source);
    const session = await openCheckerSessionNode(source);
    try {
      return fillSteps(session!, report, source);
    } finally {
      session!.close();
    }
  };
  // The interface rechecks after each fill, so a fill can build on another.
  const fill = async (source: string) => {
    for (let i = 0; i < 5; i++) {
      const next = await fillOnce(source);
      if (next === source) return source;
      source = next;
    }
    throw new Error("filling did not settle");
  };
  const stepLine = (source: string, n: string) =>
    source.split("\n").find((line) => line.startsWith(`[0${n}]`));

  test("fills citations the checker accepts", async () => {
    const source = tutorial
      .replace("given(g_1)", "given()")
      .replace("sas(1, 2, 3)", "sas()");
    const filled = await fill(source);
    expect(stepLine(filled, "1")).toBe("[01] given(g_1) -> con_seg(AB,AD)");
    expect(stepLine(filled, "4")).toBe(
      "[04] sas(1, 2, 3) -> con_tri(t_ABC,t_ADC)",
    );
  });

  test("marks what nothing earlier fills", async () => {
    const source = tutorial
      .replace(/\[03\].*/, "[03]")
      .replace("sas(1, 2, 3)", "sas()");
    expect(stepLine(await fill(source), "4")).toMatch(/sas\(.*0.*\)/);
  });

  // A step with a reason and a statement is never skipped as unfinished:
  // the checker judges it, whatever reason it is and whether or not any
  // citations are found.  Each statement below is one some reasons conclude
  // and most cannot.
  test.each([
    "con_tri(t_ABC,t_ADC)",
    "con_ang(a_BAC,a_DAC)",
    "isosceles(t_ABC)",
  ])(
    "every reason with a statement is judged, not skipped: %s",
    async (stmt) => {
      const steps = REASONS.map(
        (r, i) => `[${i + 4}] ${unfilledReason(r.name)} -> ${stmt}`,
      );
      const source = tutorial.replace(/\[04\].*/, steps.join("\n"));
      const check = async (text: string) =>
        (await checkVerifiedReportNode(text)).steps
          .filter((step) => step.status === "incomplete")
          .map((step) => REASONS[step.number - 4]?.name);
      expect(await check(source)).toEqual([]);
      expect(await check(await fillOnce(source))).toEqual([]);
    },
  );

  test("fills unfilled citations as far as it can, step by step", async () => {
    // Without step 3 only two of SAS's parts are known.
    const partial = tutorial
      .replace(/\[03\].*/, "[03]")
      .replace("sas(1, 2, 3)", unfilledReason("sas"));
    const filled = await fill(partial);
    expect(stepLine(filled, "4")).toMatch(/sas\((?=.*1)(?=.*2)(?=.*0).*\)/);
    // Once step 3 is back, the partial fill is completed.
    const restored = filled.replace(
      /\[03\].*/,
      "[03] reflex() -> ref_seg(AC, AC)",
    );
    expect(stepLine(await fill(restored), "4")).toMatch(/sas\(1, 2, 3\)/);
  });

  test("fixes a rejected step's citations only when that is accepted", async () => {
    const wrong = tutorial.replace("sas(1, 2, 3)", "sas(1, 1, 3)");
    expect(stepLine(await fill(wrong), "4")).toMatch(/sas\(1, 2, 3\)/);
    // A step no citations make right keeps them as written.
    const unfixable = tutorial.replace("sas(1, 2, 3)", "sss(1, 1, 3)");
    expect(stepLine(await fill(unfixable), "4")).toMatch(/sss\(1, 1, 3\)/);
  });
});

describe("statement field tokens", () => {
  const kinds = (text: string) =>
    scanTokens(text).map((t) =>
      t.kind === "object"
        ? `${t.object.type}:${t.object.v}`
        : `${t.kind}:${t.source}`,
    );

  test("reads objects with and without their words", () => {
    expect(kinds("M")).toEqual(["point:M"]);
    expect(kinds("AB")).toEqual(["segment:AB"]);
    expect(kinds("tri abc")).toEqual(["triangle:ABC"]);
    // A one-letter word works too, with points in lower case.
    expect(kinds("a cam = a dbm")).toEqual([
      "angle:CAM",
      "word:=",
      "angle:DBM",
    ]);
    expect(kinds("△ABC = t_DEF")).toEqual([
      "triangle:ABC",
      "word:=",
      "triangle:DEF",
    ]);
    expect(kinds("∠ABC ⊙OA □ABCD")).toEqual([
      "angle:ABC",
      "circle:OA",
      "rectangle:ABCD",
    ]);
  });

  test("marks what is written as an object but does not read", () => {
    expect(kinds("tri AB")).toEqual(["badObject:tri AB"]);
    expect(kinds("ABC")).toEqual(["badObject:ABC"]);
  });

  test("leaves words that only look like objects", () => {
    expect(kinds("angle ABC is a right angle")).toEqual([
      "angle:ABC",
      "word:is",
      "word:a",
      "word:right",
      "word:angle",
    ]);
    expect(kinds("seg BD is the angle bisector of angle ABC")).toContain(
      "word:bisector",
    );
    expect(kinds("tri ABC is an isosceles")).toEqual([
      "triangle:ABC",
      "word:is",
      "word:an",
      "word:isosceles",
    ]);
  });

  test("rewrites finished objects, keeping the cursor in place", () => {
    // The cursor at the end is still typing the last object.
    const text = "tri abc = tri DEF";
    expect(formatObjects(text, text.length, false)).toEqual({
      text: "△ABC = tri DEF",
      caret: 14,
    });
    // A pause, or the end, rewrites that one too.
    expect(formatObjects(text, text.length, true)).toEqual({
      text: "△ABC = △DEF",
      caret: 11,
    });
    // Editing in the middle: the object being typed stays, the rest move.
    expect(formatObjects("seg AB = seg CD", 6, false)).toEqual({
      text: "seg AB = CD",
      caret: 6,
    });
    expect(formatObjects("tri AB = M", null, true).text).toBe("tri AB = M");
  });

  test("reads back as a statement", () => {
    expect(read(tokensText("M is the midpoint of AB"))).toBe("midpt(AB,M)");
    expect(read(tokensText("AB = CD"))).toBe("con_seg(AB,CD)");
    expect(read(tokensText("△ABC ≅ △DEF"))).toBe("con_tri(t_ABC,t_DEF)");
  });
});
