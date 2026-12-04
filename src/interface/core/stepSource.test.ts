import { clearStep, setStepPart, stepText } from "./stepSource";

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
