import {
  clearStep,
  deleteStep,
  insertStepAfter,
  setStepPart,
  stepText,
} from "./stepSource";

const source = [
  "premises:",
  "pt: A, B",
  "[g_1] con_seg(AB, AB)",
  "-> con_seg(AB, AB)",
  "",
  "steps:",
  "[01] given(g_1) -> con_seg(AB, AB)",
  "[02]",
  "[3] reflex( // still to do",
].join("\n");

describe("stepSource", () => {
  test("reads a step's reason and statement", () => {
    expect(stepText(source, "1")).toEqual({
      reason: "given(g_1)",
      stmt: "con_seg(AB, AB)",
    });
    expect(stepText(source, "2")).toEqual({ reason: "", stmt: "" });
    expect(stepText(source, "3")).toEqual({ reason: "reflex(", stmt: "" });
    expect(stepText(source, "4")).toBeUndefined();
  });

  test("replaces one part and keeps the label and comment", () => {
    const edited = setStepPart(source, "1", "stmt", " ref_seg(AB, AB) ");
    expect(edited.split("\n")[6]).toBe("[01] given(g_1) -> ref_seg(AB, AB)");
    const reason = setStepPart(source, "3", "reason", "reflex()");
    expect(reason.split("\n")[8]).toBe("[3] reflex() // still to do");
    const stmt = setStepPart(source, "2", "stmt", "con_seg(AB, AB)");
    expect(stmt.split("\n")[7]).toBe("[02] -> con_seg(AB, AB)");
  });

  test("clears a step to its bare number", () => {
    expect(clearStep(source, "1").split("\n")[6]).toBe("[01]");
    expect(clearStep(source, "3").split("\n")[8]).toBe("[3]");
  });
});

describe("insertStepAfter", () => {
  const proof = [
    "steps:",
    "[01] given(g_2) ->  con_seg(CM,DM)",
    "[02] given(g_1) -> con_seg(AM,BM)",
    "[03] vert_ang() -> con_ang(a_CMA, a_DMB)",
    "[04] sas(1, 3, 2) -> con_tri(t_ACM,t_BDM) // last",
  ].join("\n");

  test("inserts an empty step and renumbers later steps and citations", () => {
    expect(insertStepAfter(proof, "2").split("\n")).toEqual([
      "steps:",
      "[01] given(g_2) ->  con_seg(CM,DM)",
      "[02] given(g_1) -> con_seg(AM,BM)",
      "[03]",
      "[04] vert_ang() -> con_ang(a_CMA, a_DMB)",
      "[05] sas(1, 4, 2) -> con_tri(t_ACM,t_BDM) // last",
    ]);
  });

  test("inserts after the last step, or before the first", () => {
    expect(insertStepAfter(proof, "4").split("\n").slice(-1)).toEqual(["[05]"]);
    const top = insertStepAfter(proof, "0").split("\n");
    expect(top.slice(0, 3)).toEqual([
      "steps:",
      "[01]",
      "[02] given(g_2) -> con_seg(CM,DM)",
    ]);
    expect(top[5]).toBe("[05] sas(2, 4, 3) -> con_tri(t_ACM,t_BDM) // last");
  });
});

describe("deleteStep", () => {
  const proof = [
    "steps:",
    "[01] given(g_2) -> con_seg(CM,DM)",
    "[02] given(g_1) -> con_seg(AM,BM)",
    "[03] vert_ang() -> con_ang(a_CMA, a_DMB)",
    "[04] sas(1, 3, 2) -> con_tri(t_ACM,t_BDM) // last",
  ].join("\n");

  test("removes the step and moves later steps and citations up", () => {
    expect(deleteStep(proof, "1").split("\n")).toEqual([
      "steps:",
      "[01] given(g_1) -> con_seg(AM,BM)",
      "[02] vert_ang() -> con_ang(a_CMA, a_DMB)",
      "[03] sas(0, 2, 1) -> con_tri(t_ACM,t_BDM) // last",
    ]);
  });

  test("removing the last step changes nothing else", () => {
    expect(deleteStep(proof, "4")).toBe(
      proof.split("\n").slice(0, 4).join("\n"),
    );
    expect(deleteStep(proof, "9")).toBe(proof);
  });
});
