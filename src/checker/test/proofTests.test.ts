import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";
import { presentationToProofObj } from "../verified/presentationAdapter";
import {
  checkVerifiedProofNode,
  checkVerifiedReportNode,
  openCheckerSessionNode,
  parsePresentationNode,
} from "../verified/nodeWasmLoader";
import {
  cachedMatches,
  criterionReadings,
  diagnoseCriteria,
} from "../../interface/core/diagnosis/criteria";
import { Diagnoses, diagnoseSteps } from "../../interface/core/diagnosis/steps";
import { CheckerSession } from "../verified/session";
import { VerifiedCheckReport } from "../verified/presentationTypes";
import { presentationContent } from "../../interface/core/grammarToLayout/presentationContent";
import {
  attachDiagramDependencies,
  buildAnnotatedLines,
  otherIssues,
  reportFindings,
  stepHints,
  summarizeReport,
  wrongDependencies,
} from "../../interface/core/reportAnnotations";
import { interactiveLayoutFromProofObj } from "../../interface/core/grammarToLayout/proofObjLayout";
import { VerifiedCheckOutput } from "../verified/presentationTypes";
import { SVGModes } from "../../interface/core/types/diagramTypes";

const PROOFS_DIR = join(__dirname, "../proofs");

/** Recursively collect all .txt files under a directory. */
function collectTxtFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...collectTxtFiles(full));
    } else if (entry.endsWith(".txt")) {
      results.push(full);
    }
  }
  return results;
}

const proofFiles = collectTxtFiles(PROOFS_DIR);

type Expected =
  { kind: "pass" } | { kind: "fail"; step: string } | { kind: "incomplete" };

/**
 * Parse the first line of a proof file, which records the outcome the corpus
 * author intended:
 *   // pass
 *   // fail on step N
 *   // fail incomplete
 */
function parseExpected(firstLine: string): Expected | null {
  const trimmed = firstLine.trim();
  if (trimmed === "// pass") return { kind: "pass" };
  if (trimmed === "// fail incomplete") return { kind: "incomplete" };
  const failMatch = trimmed.match(/^\/\/ fail on step (\d+)$/);
  return failMatch ? { kind: "fail", step: failMatch[1] } : null;
}

/**
 * Files whose intended outcome the verified kernel can already reproduce.  The
 * rest of the corpus needs reasons or statements that are still fail-closed,
 * and a fail-closed rejection is not evidence of anything, so asserting on it
 * would only lock in today's gaps.  Move a file here once it is in scope; a
 * file that leaves this list is a regression.
 */
const OUTCOME_ENFORCED = new Set([
  "circles/chord_bisect_conv_correct.txt",
  "circles/chord_bisect_conv_incorrect.txt",
  "circles/con_chords_intersect_arcs_correct.txt",
  "circles/con_chords_intersect_arcs_incorrect.txt",
  "circles/con_inscribed_angs_correct.txt",
  "circles/con_inscribed_angs_incorrect.txt",
  "circles/con_inscribed_angs_missing_point.txt",
  "circles/con_inscribed_angs_opposite_arcs.txt",
  "circles/con_inscribed_angs_untraced_ray.txt",
  "circles/def_radius_conv_correct.txt",
  "circles/def_radius_conv_incorrect.txt",
  "circles/def_radius_correct.txt",
  "circles/def_radius_incorrect.txt",
  "circles/inscribed_semi_correct.txt",
  "circles/inscribed_semi_incorrect.txt",
  "circles/supp_inscribed_angs_correct.txt",
  "circles/supp_inscribed_angs_incorrect.txt",
  "circles/tangent_perp_correct.txt",
  "circles/tangent_perp_incorrect.txt",
  "examples/buggypgram_opp_angs.txt",
  "examples/con_transitive_alias.txt",
  "examples/goal_reversed_correct.txt",
  "examples/goal_reversed_incorrect.txt",
  "examples/incomplete_steps_skipped.txt",
  "examples/inscribed_angles.txt",
  "examples/overlap.txt",
  "examples/rhombusOutside.txt",
  "examples/s1c1.txt",
  "examples/s1c2.txt",
  "examples/s1inc1.txt",
  "examples/s1inc2.txt",
  "examples/s1inc3.txt",
  "examples/s2inc1.txt",
  "examples/s2inc1corrected.txt",
  "examples/third_side_bug.txt",
  "examples/transversal_altext.txt",
  "examples/transversal_corresp.txt",
  "examples/transversal_sameside.txt",
  "examples/tutinc.txt",
  "examples/tutorial.txt",
  "examples/z_figure.txt",
  "examples/z_figure_incorrect.txt",
  "fill_in_questions/s1c1incomplete.txt",
  "fill_in_questions/s2c2incomplete.txt",
  "lines_angles/altext_correct.txt",
  "lines_angles/altext_incorrect.txt",
  "lines_angles/altint_conv_correct.txt",
  "lines_angles/altint_conv_incorrect.txt",
  "lines_angles/altint_correct.txt",
  "lines_angles/altint_incorrect.txt",
  "lines_angles/ang_bisect_conv_correct.txt",
  "lines_angles/ang_bisect_conv_incorrect.txt",
  "lines_angles/con_ang_transitive_correct.txt",
  "lines_angles/con_ang_transitive_incorrect.txt",
  "lines_angles/con_complements_correct.txt",
  "lines_angles/con_complements_incorrect.txt",
  "lines_angles/con_complements_same_correct.txt",
  "lines_angles/con_complements_same_incorrect.txt",
  "lines_angles/con_seg_transitive_correct.txt",
  "lines_angles/con_seg_transitive_incorrect.txt",
  "lines_angles/con_supplements_correct.txt",
  "lines_angles/con_supplements_incorrect.txt",
  "lines_angles/con_supplements_same_correct.txt",
  "lines_angles/con_supplements_same_incorrect.txt",
  "lines_angles/corresp_ang_correct.txt",
  "lines_angles/corresp_ang_incorrect.txt",
  "lines_angles/perp_transversal_correct.txt",
  "lines_angles/perp_transversal_incorrect.txt",
  "lines_angles/supp_transitive_correct.txt",
  "lines_angles/supp_transitive_incorrect.txt",
  "lines_angles/def_con_right_incorrect.txt",
  "lines_angles/linear_pair_conv_correct.txt",
  "lines_angles/linear_pair_conv_incorrect.txt",
  "lines_angles/linear_pair_correct.txt",
  "lines_angles/linear_pair_incorrect.txt",
  "lines_angles/para_transitive_correct.txt",
  "lines_angles/para_transitive_incorrect.txt",
  "lines_angles/perp_con_ang_correct.txt",
  "lines_angles/perp_con_ang_incorrect.txt",
  "lines_angles/sameside_ang_correct.txt",
  "lines_angles/sameside_ang_incorrect.txt",
  "quadrilaterals/def_parallelogram_correct.txt",
  "quadrilaterals/def_parallelogram_incorrect.txt",
  "quadrilaterals/kite_diag_perp_correct.txt",
  "quadrilaterals/kite_diag_perp_incorrect.txt",
  "quadrilaterals/kite_diag_perp_wrong_intersection.txt",
  "quadrilaterals/kite_opp_con_ang_correct.txt",
  "quadrilaterals/kite_opp_con_ang_incorrect.txt",
  "quadrilaterals/pgram_consec_angs_conv_correct.txt",
  "quadrilaterals/pgram_consec_angs_conv_incorrect.txt",
  "quadrilaterals/pgram_consec_angs_correct.txt",
  "quadrilaterals/pgram_consec_angs_incorrect.txt",
  "quadrilaterals/pgram_diag_bisect_correct.txt",
  "quadrilaterals/pgram_diag_bisect_incorrect.txt",
  "quadrilaterals/pgram_diag_bisect_wrong_intersection.txt",
  "quadrilaterals/pgram_opp_angs_correct.txt",
  "quadrilaterals/pgram_opp_angs_incorrect.txt",
  "quadrilaterals/pgram_opp_side_para_correct.txt",
  "quadrilaterals/pgram_opp_side_para_incorrect.txt",
  "quadrilaterals/pgram_opp_sides_conv_correct.txt",
  "quadrilaterals/pgram_opp_sides_conv_incorrect.txt",
  "quadrilaterals/pgram_opp_sides_correct.txt",
  "quadrilaterals/pgram_opp_sides_incorrect.txt",
  "quadrilaterals/rect_diag_con_correct.txt",
  "quadrilaterals/rect_diag_con_incorrect.txt",
  "quadrilaterals/rect_diag_con_pgram_incorrect.txt",
  "quadrilaterals/rect_diag_con_conv_rhombus_correct.txt",
  "quadrilaterals/rect_pgram_ang_correct.txt",
  "quadrilaterals/rect_pgram_ang_incorrect.txt",
  "quadrilaterals/rectangle_def_correct.txt",
  "quadrilaterals/rectangle_def_incorrect.txt",
  "quadrilaterals/rectangle_pgram_correct.txt",
  "quadrilaterals/rectangle_pgram_incorrect.txt",
  "quadrilaterals/rhombus_consec_sides_correct.txt",
  "quadrilaterals/rhombus_consec_sides_incorrect.txt",
  "quadrilaterals/rhombus_def_correct.txt",
  "quadrilaterals/rhombus_def_incorrect.txt",
  "quadrilaterals/rhombus_diag_perp_correct.txt",
  "quadrilaterals/rhombus_diag_perp_incorrect.txt",
  "quadrilaterals/rhombus_diag_perp_no_intersection.txt",
  "quadrilaterals/rhombus_opp_bisect_correct.txt",
  "quadrilaterals/rhombus_opp_bisect_incorrect.txt",
  "quadrilaterals/rhombus_pgram_correct.txt",
  "quadrilaterals/rhombus_pgram_incorrect.txt",
  "triangles/asa_duplicate_angle_incorrect.txt",
  "triangles/base_angle_conv_correct.txt",
  "triangles/base_angle_conv_incorrect.txt",
  "triangles/base_angle_correct.txt",
  "triangles/base_angle_incorrect.txt",
  "triangles/con_tri_transitive_correct.txt",
  "triangles/con_tri_transitive_incorrect.txt",
  "triangles/cpctc_ordered_premise_correct.txt",
  "triangles/cpctc_ordered_premise_incorrect.txt",
  "triangles/def_con_tri_correct.txt",
  "triangles/def_con_tri_incorrect.txt",
  "triangles/def_equiangular_correct.txt",
  "triangles/def_equiangular_incorrect.txt",
  "triangles/def_equilateral_correct.txt",
  "triangles/def_equilateral_incorrect.txt",
  "triangles/equiang_equilat_correct.txt",
  "triangles/equiang_equilat_incorrect.txt",
  "triangles/equilat_equiang_correct.txt",
  "triangles/equilat_equiang_incorrect.txt",
  "triangles/sas_duplicate_side_incorrect.txt",
  "triangles/castc_correct.txt",
  "triangles/castc_incorrect.txt",
  "triangles/sas_sim_correct.txt",
  "triangles/sas_sim_incorrect.txt",
  "triangles/sss_sim_correct.txt",
  "triangles/sss_sim_incorrect.txt",
  "triangles/sim_tri_transitive_correct.txt",
  "triangles/sim_tri_transitive_incorrect.txt",
  "triangles/third_angle_correct.txt",
  "triangles/third_angle_incorrect.txt",
]);

const stepsBlamedBy = (report: VerifiedCheckOutput): string[] => {
  const issues = "issues" in report ? report.issues : report.errors;
  return issues.flatMap((issue) => {
    const steps = (issue.details as { steps?: unknown } | undefined)?.steps;
    return Array.isArray(steps) ? (steps as string[]) : [];
  });
};

describe("intended corpus outcomes", () => {
  const enforced = proofFiles.filter((file) =>
    OUTCOME_ENFORCED.has(relative(PROOFS_DIR, file).split(sep).join("/")),
  );

  test("every enforced file exists", () => {
    expect(enforced).toHaveLength(OUTCOME_ENFORCED.size);
  });

  test.each(enforced)("%s", async (filePath) => {
    const text = readFileSync(filePath, "utf-8");
    const expected = parseExpected(text.split("\n")[0]);
    if (!expected) throw new Error("missing outcome comment");
    const report = await checkVerifiedProofNode(text);

    if (expected.kind === "pass") {
      expect(report.isCorrect).toBe(true);
      return;
    }
    expect(report.isCorrect).toBe(false);
    if (expected.kind === "fail") {
      // The kernel must blame the step the corpus author blamed, not merely
      // reject the proof somewhere.
      expect(stepsBlamedBy(report)).toContain(expected.step);
    }
  });
});

describe("extracted Rocq API corpus tests", () => {
  test.each(proofFiles)("%s", async (filePath) => {
    const text = readFileSync(filePath, "utf-8");
    const [presentation, report] = await Promise.all([
      parsePresentationNode(text),
      checkVerifiedProofNode(text),
    ]);
    expect(typeof report.isCorrect).toBe("boolean");
    expect("issues" in report ? report.issues : report.errors).toBeInstanceOf(
      Array,
    );

    // Rocq preserves arc literals such as BR_OB, but the TypeScript geometry
    // object model has no Arc variant, so the adapter refuses them rather
    // than drawing something lossy.
    if (/[A-Z]{2}_[A-Z]{2}/.test(text)) {
      expect(() => presentationToProofObj(presentation)).toThrow(
        "Unsupported presentation object",
      );
      return;
    }
    const proof = presentationToProofObj(presentation);
    expect(proof.steps).toHaveLength(
      presentation.givens.length + presentation.steps.length,
    );
    expect(presentationContent(proof)).toBeDefined();
  });

  // Cheaper than a theorem and enough: a report can only name a premise the
  // problem actually states, and that is checkable on every file we have.
  test.each(proofFiles)("%s reports only real premises", async (filePath) => {
    const report = await checkVerifiedReportNode(
      readFileSync(filePath, "utf8"),
    );
    const stated = new Set(report.problem?.premises ?? []);
    for (const step of report.steps) {
      for (const premise of step.diagramDependencies) {
        expect(stated).toContain(premise);
      }
      // Each is named once however many dependencies leaned on it.
      expect(new Set(step.diagramDependencies).size).toBe(
        step.diagramDependencies.length,
      );
    }
  });

  test("exports every audited rich-report field", async () => {
    const source = readFileSync(
      join(PROOFS_DIR, "examples/tutorial.txt"),
      "utf8",
    );
    const report = await checkVerifiedReportNode(source);
    expect(report.verdict).toBe("accepted");
    expect(report.problem?.conclusion).toBe("con_tri(t_ABC,t_ADC)");
    expect(report.presentation?.steps.length).toBeGreaterThan(0);
    expect(report).toEqual(
      expect.objectContaining({
        steps: expect.any(Array),
        graph: expect.any(Object),
        duplicates: expect.any(Array),
        goal: expect.any(Object),
        issues: expect.any(Array),
        errors: expect.any(Array),
        diagnostics: expect.any(Array),
      }),
    );
  });

  test("reports each step of an accepted proof", async () => {
    const source = readFileSync(
      join(PROOFS_DIR, "examples/tutorial.txt"),
      "utf8",
    );
    const report = await checkVerifiedReportNode(source);
    expect(report.steps.map((step) => step.status)).toEqual([
      "accepted",
      "accepted",
      "accepted",
      "accepted",
    ]);
    expect(report.steps[3]).toEqual(
      expect.objectContaining({
        number: 4,
        reason: "sas",
        conclusion: "con_tri(t_ABC,t_ADC)",
        dependencies: [1, 2, 3],
      }),
    );
    expect(report.steps[0].source).toContain("given(g_1)");
    // The dependency graph is acyclic by construction: a step can only cite
    // facts proved before it.
    expect(report.graph).toEqual({
      nodes: [1, 2, 3, 4],
      edges: [
        [1, 4],
        [2, 4],
        [3, 4],
      ],
      cycles: [],
      unusedSteps: [],
    });
    expect(report.goal.provedBy).toBe(4);
    // Citing a premise with `given` is not a second derivation of it.
    expect(report.duplicates).toEqual([]);
  });

  test("blames the step that failed", async () => {
    const source = readFileSync(
      join(PROOFS_DIR, "examples/tutinc.txt"),
      "utf8",
    );
    const report = await checkVerifiedReportNode(source);
    expect(report.verdict).toBe("rejected_proof");
    expect(report.steps.map((step) => step.status)).toEqual([
      "accepted",
      "accepted",
      "accepted",
      "rejected",
    ]);
    expect(report.steps[3].diagnostics.length).toBeGreaterThan(0);
    // The goal is stated by the rejected step, so nothing proved it -- which
    // is a different complaint from never stating it at all.
    expect(report.goal.provedBy).toBeNull();
    expect(report.goal.diagnostics[0].message).toBe(
      "step 4 states the goal but was not accepted",
    );
    expect(report.graph.unusedSteps).toEqual([]);
  });

  // A step that cites the failure is unjudgeable; a step that does not is
  // still judged on its own merits, however far below the failure it sits.
  const dependentAndIndependent = `// fail on step 2
title: "One bad step, one dependent, one independent"
premises:
pt: A (0, 0, t), B (1, 0, t), C (2, 0, t), D (3, 0, t)
tri: t_ABC t_ADC
[g_1] con_seg(AB,AD)
[g_2] con_ang(a_BAC,a_DAC)
-> con_seg(AB,AD)

steps:
[01] given(g_1) -> con_seg(AB,AD)
[02] sss(1, 1, 1) -> con_tri(t_ABC,t_ADC)
[03] cpctc(2) -> con_seg(BC,DC)
[04] given(g_2) -> con_ang(a_BAC,a_DAC)
[05] reflex() -> ref_seg(AC,AC)
`;

  test("blocks only the steps that cite a failure", async () => {
    const report = await checkVerifiedReportNode(dependentAndIndependent);
    expect(report.steps.map((step) => step.status)).toEqual([
      "accepted",
      "rejected",
      "blocked",
      "accepted",
      "accepted",
    ]);
    expect(report.steps[2].diagnostics[0].message).toContain("not judged");
  });

  // Citing forwards always fails, but the graph still shows the ring, which
  // is the useful thing to say about it.
  const cyclic = `// fail on step 1
title: "Cyclic citation"
premises:
pt: A (0, 0, t), B (1, 0, t), C (2, 0, t), D (3, 0, t)
tri: t_ABC t_ADC
[g_1] con_seg(AB,AD)
-> con_tri(t_ABC,t_ADC)

steps:
[01] cpctc(2) -> con_seg(AB,AD)
[02] cpctc(1) -> con_ang(a_BAC,a_DAC)
`;

  test("reports a citation cycle", async () => {
    const report = await checkVerifiedReportNode(cyclic);
    expect(report.graph.edges).toEqual([
      [2, 1],
      [1, 2],
    ]);
    expect(report.graph.cycles).toEqual([[1, 2]]);
  });

  test("summarizes a report the way the harness shows it", async () => {
    const accepted = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/tutorial.txt"), "utf8"),
    );
    expect(summarizeReport(accepted)).toBe(
      "Accepted by the verified checker. (goal reached at step 4)",
    );
    expect(reportFindings(accepted)).toEqual([]);

    const rejected = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/tutinc.txt"), "utf8"),
    );
    expect(summarizeReport(rejected)).toBe("Rejected by the verified checker.");
    expect(reportFindings(rejected)).toEqual([
      "Goal: step 4 states the goal but was not accepted",
      "Rejected step: 4",
    ]);
  });

  test("skips incomplete steps and checks the rest", async () => {
    const report = await checkVerifiedReportNode(
      readFileSync(
        join(PROOFS_DIR, "examples/incomplete_steps_skipped.txt"),
        "utf8",
      ),
    );
    expect(report.steps.map((step) => step.status)).toEqual([
      "accepted",
      "incomplete",
      "accepted",
      "incomplete",
      "accepted",
      "accepted",
      "incomplete",
    ]);
    expect(summarizeReport(report)).toBe(
      "Accepted by the verified checker. (goal reached at step 6)",
    );
    expect(reportFindings(report)).toEqual([
      "Incomplete, so skipped: steps 2, 4, 7",
    ]);
    // An incomplete step proves nothing, so it is never "unused" either.
    expect(report.graph.unusedSteps).toEqual([]);

    // A step that cites an incomplete one is still not accepted.
    const cited = await checkVerifiedReportNode(
      [
        'title: "x"',
        "premises:",
        "pt: A (0, 0, t), B (1, 0, t), C (2, 0, t), D (3, 0, t)",
        "seg: AB CD",
        "[g_1] con_seg(AB, CD)",
        "-> con_seg(CD, AB)",
        "",
        "steps:",
        "[01] given(g_1) ->",
        "[02] con_seg_transitive(1, 1) -> con_seg(CD, AB)",
      ].join("\n"),
    );
    expect(cited.steps.map((step) => step.status)).toEqual([
      "incomplete",
      "blocked",
    ]);
    expect(summarizeReport(cited)).toBe("Rejected by the verified checker.");
  });

  test("lists each issue the findings do not already state", async () => {
    const rejected = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/tutinc.txt"), "utf8"),
    );
    expect(otherIssues(rejected).map((issue) => issue.split(":")[0])).toEqual([
      "reason_dep_type_mismatch",
    ]);
  });

  test("hands the layout the diagram premise a step consulted", async () => {
    const report = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/s1c1.txt"), "utf8"),
    );
    const proof = presentationToProofObj(report.presentation!, report.rays);
    attachDiagramDependencies(proof, report);
    const deps = proof.steps
      .filter((step) => step.diagramDeps)
      .map((step) => [
        step.stepNumber,
        step.diagramDeps!.map((dep) => dep.stepNumber),
      ]);
    expect(deps).toEqual([
      ["3", ["d_1"]],
      ["6", ["d_2"]],
    ]);
  });

  test("draws one angle for every spelling the checker treats as the same", async () => {
    // [d_1] on_line(PR, T): from P, T and R are on one ray.
    const report = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/rhombusOutside.txt"), "utf8"),
    );
    const proof = presentationToProofObj(report.presentation!, report.rays);
    const ctx = presentationContent(proof);
    expect(ctx.getAngle("QPT")).toBeDefined();
    expect(ctx.getAngle("QPR")).toBe(ctx.getAngle("QPT"));
    expect(ctx.getAngle("RPS")).toBe(ctx.getAngle("TPS"));
    // Without the checker's rays, the spellings stay apart.
    const unlinked = presentationContent(
      presentationToProofObj(report.presentation!),
    );
    expect(unlinked.getAngle("QPR")).not.toBe(unlinked.getAngle("QPT"));
  });

  test("draws the lines a premise implies", async () => {
    const drawn = async (file: string) => {
      const presentation = await parsePresentationNode(
        readFileSync(join(PROOFS_DIR, file), "utf8"),
      );
      const ctx = presentationContent(presentationToProofObj(presentation));
      return ctx.ctx.segments.map((segment) => segment.label);
    };
    // The whole transversal, though only the stubs past E and F are named.
    expect(await drawn("lines_angles/altext_correct.txt")).toContain("TR");
    // An inscribed angle's sides are chords of the circle.
    expect(await drawn("circles/inscribed_semi_correct.txt")).toEqual(
      expect.arrayContaining(["BR", "RD"]),
    );
  });

  test("marks the failed step and only the failed step", async () => {
    const source = readFileSync(
      join(PROOFS_DIR, "examples/tutinc.txt"),
      "utf8",
    );
    const report = await checkVerifiedReportNode(source);
    const unaccepted = new Map(
      report.steps
        .filter((step) => step.status !== "accepted")
        .map((step) => [String(step.number), step] as const),
    );
    const marked = buildAnnotatedLines(source, unaccepted)
      .filter((line) => line.status !== undefined)
      .map((line) => [line.text.trim().slice(0, 4), line.status]);
    expect(marked).toEqual([["[04]", "rejected"]]);
  });

  test("marks a dependency of the wrong kind in the editor and layout", async () => {
    const source = readFileSync(
      join(PROOFS_DIR, "examples/tutinc.txt"),
      "utf8",
    );
    const report = await checkVerifiedReportNode(source);
    const unaccepted = new Map(
      report.steps
        .filter((step) => step.status !== "accepted")
        .map((step) => [String(step.number), step] as const),
    );
    // sss(1, 2, 3): step 2 states con_ang, so the "2" is squiggled.
    const step4 = buildAnnotatedLines(source, unaccepted, report).find((line) =>
      line.text.startsWith("[04]"),
    )!;
    expect(
      step4.squiggles!.map(({ start, end }) => step4.text.slice(start, end)),
    ).toEqual(["2"]);

    const wrong = wrongDependencies(report);
    expect(wrong).toEqual(new Map([["4", new Set([1])]]));
    const proof = presentationToProofObj(report.presentation!, report.rays);
    const ctx = presentationContent(proof);
    const layout = interactiveLayoutFromProofObj(
      proof,
      ctx,
      new Set(["4"]),
      wrong,
    );
    // Connected to steps 1 and 3; step 2 is replaced by the red "?".
    expect(layout.steps[3].dependsOn).toEqual(["1", "?", "3"]);
  });

  describe("checker sessions", () => {
    const s1inc1 = readFileSync(
      join(PROOFS_DIR, "examples/s1inc1.txt"),
      "utf8",
    );

    test("judge a candidate step against the steps accepted before it", async () => {
      const session = (await openCheckerSessionNode(s1inc1))!;
      try {
        expect(session.accepts(4, "reflex()", "ref_seg(BD,BD)")).toBe(true);
        // Reflexivity relates an object to itself only.
        expect(session.accepts(4, "reflex()", "ref_seg(AB,CD)")).toBe(false);
        // Step 4 is not before position 4, and step 5 was never accepted.
        expect(session.accepts(4, "cpctc(4)", "con_ang(a_BAD,a_DCB)")).toBe(
          false,
        );
        expect(session.accepts(6, "cpctc(4)", "con_ang(a_BAD,a_DCB)")).toBe(
          false,
        );
      } finally {
        session.close();
      }
    });

    test("match a fact to a slot up to its spellings", async () => {
      const session = (await openCheckerSessionNode(s1inc1))!;
      try {
        const loose = (expected: string, actual: string) =>
          session.matches("loose", expected, actual);
        expect(loose("con_seg(BD,DB)", "ref_seg(BD,BD)")).toBe(true);
        expect(loose("con_seg(DC,AB)", "con_seg(AB,DC)")).toBe(true);
        expect(loose("con_seg(BD,DB)", "con_seg(AB,DC)")).toBe(false);
      } finally {
        session.close();
      }
    });

    test("list the templates a reason is checked against", async () => {
      const session = (await openCheckerSessionNode(s1inc1))!;
      try {
        const sas = session.needs(4, "sas(1, 1, 1)", "con_tri(t_ABD,t_CDB)");
        expect(sas?.length).toBeGreaterThan(0);
        expect(sas![0].slots.map((s) => s.matcher)).toEqual([
          "loose",
          "loose",
          "loose",
        ]);
        // cpctc has a rule of its own.
        expect(session.needs(5, "cpctc(4)", "con_seg(AB,CD)")).toBeNull();
      } finally {
        session.close();
      }
    });

    test("a source whose problem does not parse opens no session", async () => {
      expect(await openCheckerSessionNode("not a proof")).toBeNull();
    });
  });

  describe("step diagnosis", () => {
    const withSession = async <T>(
      source: string,
      run: (session: CheckerSession) => T,
    ): Promise<T> => {
      const session = (await openCheckerSessionNode(source))!;
      try {
        return run(session);
      } finally {
        session.close();
      }
    };
    /** Check `source`, diagnose it, and annotate its lines. */
    const annotateSource = async (source: string) => {
      const report = await checkVerifiedReportNode(source);
      const diagnoses = await withSession(source, (session) =>
        diagnoseSteps(session, report),
      );
      const unaccepted = new Map(
        report.steps
          .filter((step) => step.status !== "accepted")
          .map((step) => [String(step.number), step] as const),
      );
      const lines = buildAnnotatedLines(source, unaccepted, report, diagnoses);
      const squiggled = (prefix: string) => {
        const line = lines.find((l) => l.text.startsWith(prefix))!;
        return (line.squiggles ?? []).map(({ start, end }) =>
          line.text.slice(start, end),
        );
      };
      return { report, diagnoses, squiggled };
    };
    const annotate = (file: string) =>
      annotateSource(readFileSync(join(PROOFS_DIR, file), "utf8"));
    /** A proof file with `from` replaced by `to`, which must occur once. */
    const mutate = (file: string, from: string, to: string) => {
      const source = readFileSync(join(PROOFS_DIR, file), "utf8");
      expect(source.split(from).length).toBe(2);
      return source.replace(from, to);
    };
    const readingsAt = (diagnoses: Diagnoses, step: string) => {
      const d = diagnoses.get(step);
      return d?.kind === "criterion" ? d.readings : undefined;
    };
    /** The first rule failure the checker reports, which carries a note. */
    const ruleFailure = (report: VerifiedCheckReport) =>
      [...report.issues, ...report.errors].find(
        (i) => i.code === "reason_application_error",
      );

    test("s1inc1 is read as SAS at B, one reflexive step short", async () => {
      const { diagnoses } = await annotate("examples/s1inc1.txt");
      expect(diagnoses.get("4")?.kind).toBe("criterion");
      expect([...readingsAt(diagnoses, "4")!]).toEqual([
        {
          reason: "sas",
          parts: [
            {
              index: 0,
              requires: "con_seg(BD,DB)",
              status: "derivable",
              by: "reflex()",
              statement: "ref_seg(BD,BD)",
              cited: "1",
            },
            {
              index: 1,
              requires: "con_ang(a_DBA,a_BDC)",
              status: "cited",
              ref: "3",
            },
            {
              index: 2,
              requires: "con_seg(AB,CD)",
              status: "cited",
              ref: "2",
            },
          ],
        },
      ]);
      expect(readingsAt(diagnoses, "4")!.ownReason).toBe("sas");
    });

    test("every accepted templated step reads as fully cited", async () => {
      // Grading reads the kernel's own templates, so a step the kernel
      // accepted must grade as its own reason with every part cited.  Each
      // accepted step is re-diagnosed as if it alone had been rejected.
      const drifted: Array<[string, number, string]> = [];
      for (const file of proofFiles) {
        const source = readFileSync(file, "utf8");
        const report = await checkVerifiedReportNode(source);
        const steps = report.steps.filter((s) => s.status === "accepted");
        if (!steps.length) continue;
        await withSession(source, (session) => {
          const matches = cachedMatches(session);
          for (const step of steps) {
            const asRejected = { ...step, status: "rejected" as const };
            const best = criterionReadings(
              session,
              matches,
              report,
              asRejected,
            );
            if (!best) continue;
            const own = best[0];
            if (
              own?.reason !== step.reason ||
              !own.parts.every((p) => p.status === "cited")
            )
              drifted.push([
                relative(PROOFS_DIR, file),
                step.number,
                step.reason ?? "",
              ]);
          }
        });
      }
      expect(drifted).toEqual([]);
    });

    test("s1inc1: the shared side is missing, not the angle", async () => {
      const { report, diagnoses, squiggled } = await annotate(
        "examples/s1inc1.txt",
      );
      // sas(1, 3, 2): read as SAS at B, slot 1 needs BD, so the "1" is wrong.
      expect(squiggled("[04]")).toEqual(["1"]);
      expect(wrongDependencies(report, diagnoses).get("4")).toEqual(
        new Set([0]),
      );
      const hint = stepHints(report, diagnoses).get("4")!;
      expect(hint.missing.map((s) => s.arguments.map((a) => a.v))).toEqual([
        ["BD", "DB"],
      ]);
      expect(hint.unestablished).toEqual([]);
    });

    test("tutinc: the parts cited fit sas", async () => {
      const { report, diagnoses, squiggled } = await annotate(
        "examples/tutinc.txt",
      );
      // The reason name and the angle cited where sss wants a side.
      expect(squiggled("[04]")).toEqual(["sss", "2"]);
      // Nothing is missing, so the diagram marks nothing extra.
      expect(stepHints(report, diagnoses).get("4")).toBeUndefined();
    });

    test("rect_pgram_ang: the parallelogram cited is not this quadrilateral", async () => {
      const { report, diagnoses, squiggled } = await annotate(
        "quadrilaterals/rect_pgram_ang_incorrect.txt",
      );
      expect(readingsAt(diagnoses, "3")![0].reason).toBe("rect_pgram_ang");
      expect(squiggled("[03]")).toEqual(["2"]);
      const hint = stepHints(report, diagnoses).get("3")!;
      expect(hint.unestablished.map((s) => s.function)).toEqual([
        "parallelogram",
      ]);
      expect(hint.unestablished[0].arguments.map((a) => a.v)).toEqual(["EFGH"]);
    });

    test("def_con_tri: three established parts already fit sas", async () => {
      const { diagnoses, squiggled } = await annotate(
        "triangles/def_con_tri_incorrect.txt",
      );
      const readings = readingsAt(diagnoses, "7")!;
      expect(readings.ownReason).toBe("def_con_tri");
      expect(readings[0].reason).toBe("sas");
      expect(readings[0].parts.every((p) => p.status !== "unknown")).toBe(true);
      expect(squiggled("[07]")[0]).toBe("def_con_tri");
    });

    test("sss_sim: the second proportion is the wrong one", async () => {
      const { report, diagnoses, squiggled } = await annotate(
        "triangles/sss_sim_incorrect.txt",
      );
      const [best] = readingsAt(diagnoses, "3")!;
      expect(best.reason).toBe("sss_sim");
      expect(best.parts.map((p) => p.status)).toEqual(["cited", "unknown"]);
      expect(squiggled("[03]")).toEqual(["2"]);
      const hint = stepHints(report, diagnoses).get("3")!;
      expect(hint.unestablished.map((s) => s.function)).toEqual(["proportion"]);
    });

    test("altint_conv: an angle spelled along its rays still fits", async () => {
      // s1c1 cites con_ang(a_CAM, a_DBM); the transversal names the angles
      // a_CAB and a_DBA, and M lies on AB.  Re-diagnosed as if rejected, the
      // citation must still be read as supplying the slot.
      const source = readFileSync(
        join(PROOFS_DIR, "examples/s1c1.txt"),
        "utf8",
      );
      const report = await checkVerifiedReportNode(source);
      const step = report.steps.find((s) => s.reason === "altint_conv")!;
      const readings = await withSession(source, (session) =>
        criterionReadings(session, cachedMatches(session), report, {
          ...step,
          status: "rejected",
        }),
      );
      expect(readings![0].parts.map((p) => p.status)).toEqual(["cited"]);
    });

    test("s1inc2: parts cited in the wrong slots are not missing", async () => {
      const { report, diagnoses, squiggled } = await annotate(
        "examples/s1inc2.txt",
      );
      // aas(2, 3, 4): the parts cited fit rhl, with 2 and 3 swapped.
      expect(squiggled("[05]")).toEqual(["aas", "2"]);
      // The right angle and the hypotenuse are cited, so nothing is drawn
      // as missing.
      expect(stepHints(report, diagnoses).get("5")).toBeUndefined();
    });

    test("s2inc2: cpctc's conclusion is drawn red, without the expected part", async () => {
      const { report, diagnoses, squiggled } = await annotate(
        "examples/s2inc2.txt",
      );
      // The note says the parts do not correspond; the search finds that
      // changing one angle is accepted.
      expect(diagnoses.get("5")?.kind).toBe("conclusion");
      expect(ruleFailure(report)?.details).toMatchObject({
        note: "parts_not_corresponding_in_triangles",
        expected: "a_MXW",
      });
      expect(squiggled("[05]")).toEqual(["a_MYZ", "a_MWX"]);
      const hints = stepHints(report, diagnoses);
      expect(hints.get("5")).toEqual({
        missing: [],
        unestablished: [],
        wrongConclusion: true,
        wrongStatementType: false,
      });

      // In step 5's frame both concluded angles are red and ticked; the
      // expected a_MXW, which stays in the issue details, is not drawn.
      const proof = presentationToProofObj(report.presentation!, report.rays);
      const content = presentationContent(proof);
      const ctx = presentationContent(proof);
      const layout = interactiveLayoutFromProofObj(
        proof,
        content,
        new Set(["5"]),
        wrongDependencies(report, diagnoses),
        hints,
      );
      const step5 = layout.steps[4];
      // The renderer draws a step's own conclusion with mode Derived.
      step5.additions({ ctx, frame: "f", mode: SVGModes.Derived });
      const angle = (name: string) => ctx.getAngle(name);
      expect(angle("MYZ")?.modes.get("f")).toBe(SVGModes.Inconsistent);
      expect(angle("MWX")?.modes.get("f")).toBe(SVGModes.Inconsistent);
      expect(angle("MYZ")?.ticks.has("f")).toBe(true);
      expect(angle("MWX")?.ticks.has("f")).toBe(true);
      // An angle without a tick is not rendered.
      expect(angle("MXW")?.modes.get("f")).not.toBe(SVGModes.Inconsistent);
      expect(angle("MXW")?.ticks.has("f") ?? false).toBe(false);
    });

    test.each([
      // [proof, step, note, squiggled conclusion]
      [
        "triangles/castc_incorrect.txt",
        "[04]",
        "parts_not_corresponding_in_triangles",
        ["a_BCA", "a_DEF"],
      ],
      [
        "triangles/cpctc_ordered_premise_incorrect.txt",
        "[02]",
        "parts_not_corresponding_in_triangles",
        ["AB", "EF"],
      ],
      [
        "lines_angles/def_con_right_incorrect.txt",
        "[03]",
        "right_angles_dont_match_conclusion",
        ["a_ABC", "a_FDE"],
      ],
      [
        "quadrilaterals/kite_opp_con_ang_incorrect.txt",
        "[02]",
        "angles_not_opp_angles_of_quad",
        ["a_ABC", "a_BCD"],
      ],
      [
        "circles/def_radius_incorrect.txt",
        "[02]",
        "segs_not_radii_of_circle",
        ["OB", "AB"],
      ],
      [
        "quadrilaterals/kite_diag_perp_wrong_intersection.txt",
        "[02]",
        "no_intersect_seg_premise_for_diagonals_at_this_point",
        ["AC", "BD", "B"],
      ],
      [
        "quadrilaterals/pgram_diag_bisect_wrong_intersection.txt",
        "[02]",
        "no_intersect_seg_premise_for_diagonals_at_this_point",
        ["AC", "BD", "A"],
      ],
    ])(
      "%s: %s has a wrong conclusion (%s)",
      async (file, prefix, note, expected) => {
        const { report, diagnoses, squiggled } = await annotate(file);
        const details = ruleFailure(report)?.details;
        expect(details).toMatchObject({ note });
        expect(details).toHaveProperty("expected");
        const step = String(parseInt(prefix.slice(1), 10));
        expect(diagnoses.get(step)?.kind).toBe("conclusion");
        expect(squiggled(prefix)).toEqual(expected);
        expect(stepHints(report, diagnoses).get(step)?.wrongConclusion).toBe(
          true,
        );
      },
    );

    test("a note whose fix is a missing premise draws nothing", async () => {
      // No intersect_seg premise places N, and no change to the conclusion
      // helps, so the note stays in the report and nothing is drawn.
      const { report, diagnoses, squiggled } = await annotate(
        "quadrilaterals/rhombus_diag_perp_no_intersection.txt",
      );
      expect(ruleFailure(report)?.details).toMatchObject({
        note: "no_intersect_seg_premise_for_diagonals_at_this_point",
      });
      expect(diagnoses.get("2")).toBeUndefined();
      expect(squiggled("[02]")).toEqual([]);
    });

    test.each([
      [
        "def_midpt names a segment that is not a half",
        "examples/goal_reversed_correct.txt",
        [
          "[02] def_midpt(1) -> con_seg(AM, MB)",
          "[02] def_midpt(1) -> con_seg(AM, AB)",
        ],
        "[02]",
        "segs_not_subsegments_meeting_at_midpt",
        ["AM", "AB"],
      ],
      [
        "given restates its premise with a different part",
        "examples/tutorial.txt",
        [
          "[01] given(g_1) -> con_seg(AB,AD)",
          "[01] given(g_1) -> con_seg(AB,AC)",
        ],
        "[01]",
        "given_restated_differently",
        ["AB", "AC"],
      ],
    ])("%s", async (_name, file, [from, to], prefix, note, expected) => {
      const { report, diagnoses, squiggled } = await annotateSource(
        mutate(file, from, to),
      );
      expect(ruleFailure(report)?.details).toMatchObject({ note });
      expect(diagnoses.get(String(parseInt(prefix.slice(1), 10)))?.kind).toBe(
        "conclusion",
      );
      expect(squiggled(prefix)).toEqual(expected);
    });

    test("a statement the reason cannot conclude: name squiggled, objects red", async () => {
      // reflex concludes ref_seg or ref_ang, never con_seg.
      const { report, diagnoses, squiggled } = await annotateSource(
        mutate(
          "examples/tutorial.txt",
          "[03] reflex() -> ref_seg(AC, AC)",
          "[03] reflex() -> con_seg(AB, AD)",
        ),
      );
      expect(
        [...report.issues, ...report.errors].find(
          (i) => i.code === "reason_stmt_mismatch",
        )?.details,
      ).toMatchObject({ actualStatement: "con_seg" });
      const hints = stepHints(report, diagnoses);
      expect(hints.get("3")).toMatchObject({
        wrongConclusion: false,
        wrongStatementType: true,
      });
      expect(squiggled("[03]")).toEqual(["con_seg"]);

      const proof = presentationToProofObj(report.presentation!, report.rays);
      const content = presentationContent(proof);
      const ctx = presentationContent(proof);
      const layout = interactiveLayoutFromProofObj(
        proof,
        content,
        new Set(["3"]),
        wrongDependencies(report, diagnoses),
        hints,
      );
      layout.steps[2].additions({ ctx, frame: "f", mode: SVGModes.Derived });
      expect(ctx.getSegment("AB")?.modes.get("f")).toBe(SVGModes.Inconsistent);
      expect(ctx.getSegment("AD")?.modes.get("f")).toBe(SVGModes.Inconsistent);
    });

    test("search, stage 1: one citation replaced", async () => {
      // sas(1, 2, 1) cites step 1 for both sides.  Either "1" could become
      // step 3; the search takes the first edit the checker accepts.
      const { report, diagnoses, squiggled } = await annotateSource(
        mutate(
          "examples/tutorial.txt",
          "[04] sas(1, 2, 3)",
          "[04] sas(1, 2, 1)",
        ),
      );
      expect(diagnoses.get("4")).toEqual({
        kind: "citation",
        slots: [0],
        fix: "sas(3, 2, 1)",
      });
      expect(squiggled("[04]")).toEqual(["1"]);
      expect(stepHints(report, diagnoses).get("4")).toBeUndefined();
    });

    test("search, stage 1: two citations swapped", async () => {
      // sas(2, 1, 3): the side and the angle are in each other's slots.
      const { report, diagnoses, squiggled } = await annotateSource(
        mutate(
          "examples/tutorial.txt",
          "[04] sas(1, 2, 3)",
          "[04] sas(2, 1, 3)",
        ),
      );
      expect(diagnoses.get("4")).toEqual({
        kind: "citation",
        slots: [0, 1],
        fix: "sas(1, 2, 3)",
      });
      expect(squiggled("[04]")).toEqual(["2", "1"]);
      expect(wrongDependencies(report, diagnoses).get("4")).toEqual(
        new Set([0, 1]),
      );
    });

    test("search, stage 2: one object in the conclusion replaced", async () => {
      // reflex relates a segment to itself; the checker's note is
      // objs_not_equal, and the search finds the fix.
      const { report, diagnoses, squiggled } = await annotateSource(
        mutate(
          "examples/tutorial.txt",
          "[03] reflex() -> ref_seg(AC, AC)",
          "[03] reflex() -> ref_seg(AC, AB)",
        ),
      );
      expect(ruleFailure(report)?.details).toMatchObject({
        note: "objs_not_equal",
      });
      expect(diagnoses.get("3")?.kind).toBe("conclusion");
      // One accepted edit is enough to mark every object in the conclusion.
      expect(squiggled("[03]")).toEqual(["AC", "AB"]);
      expect(stepHints(report, diagnoses).get("3")?.wrongConclusion).toBe(true);
    });
  });

  test("names the diagram premise a step consulted", async () => {
    const report = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/s1c1_dupe_stmts.txt"), "utf8"),
    );
    // vert_ang takes no step dependency: what it uses is the crossing premise.
    const vertAng = report.steps.find((step) => step.reason === "vert_ang")!;
    expect(vertAng.dependencies).toEqual([]);
    expect(vertAng.diagramDependencies).toEqual(["intersect_seg(AB,CD,M)"]);
    // A step that consults no diagram premise says so.
    const given = report.steps.find((step) => step.reason === "given")!;
    expect(given.diagramDependencies).toEqual([]);
  });

  test("names the transversal a parallel-line rule validated", async () => {
    const report = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "lines_angles/altint_correct.txt"), "utf8"),
    );
    const altint = report.steps.find((step) => step.reason === "altint")!;
    expect(altint.diagramDependencies).toEqual([
      "transversal(A,B,T,E,C,D,R,F)",
    ]);
  });

  test("names the premise that placed a ray on a diagonal", async () => {
    // PR runs past the diagonal PT.  No seg: line declares it; the triangle
    // t_QPR makes its ends distinct.
    const report = await checkVerifiedReportNode(
      readFileSync(
        join(PROOFS_DIR, "quadrilaterals/rhombus_opp_bisect_ray_correct.txt"),
        "utf8",
      ),
    );
    expect(report.verdict).toBe("accepted");
    const bisect = report.steps.find(
      (step) => step.reason === "rhombus_opp_bisect",
    )!;
    expect(bisect.diagramDependencies).toEqual(["on_line(PR,T)"]);
  });

  test("names the premises a triangle criterion transported an angle along", async () => {
    const report = await checkVerifiedReportNode(
      readFileSync(join(PROOFS_DIR, "examples/overlap.txt"), "utf8"),
    );
    const asa = report.steps.find((step) => step.reason === "asa")!;
    // Reached from inside the correspondence search, two layers down, and
    // reported once each however many dependencies leaned on them.
    expect(asa.diagramDependencies.slice().sort()).toEqual([
      "on_line(DG,H)",
      "on_line(EG,F)",
    ]);
  });

  test("reports a fact derived twice", async () => {
    const source = readFileSync(
      join(PROOFS_DIR, "examples/s1c1_dupe_stmts.txt"),
      "utf8",
    );
    const report = await checkVerifiedReportNode(source);
    expect(report.duplicates).toHaveLength(1);
    expect(report.duplicates[0]).toEqual({
      statement: "con_ang(a_AMC,a_DMB)",
      first: { kind: "step", step: 3 },
      again: { kind: "step", step: 5 },
    });
  });

  test("names each kind of unreadable step", async () => {
    const source = [
      'title: "unreadable steps"',
      "premises:",
      "pt: A (0, 0, t), B (1, 0, t), C (0, 1, t)",
      "seg: AB BC",
      "-> con_seg(AB, BC)",
      "",
      "steps:",
      "[01]",
      "[02] -> con_seg(AB, BC)",
      "[03] sas(1, 2, 3) ->",
      "[04]   // still to do",
      "[05 reflex() -> ref_seg(AB, AB)",
      "[06] reflex() ref_seg(AB, AB)",
      "[07] sas(1, x, 3) -> con_seg(AB, BC)",
      "[08] reflex() -> ref_seg(AB, AB",
      "[09] reflex() -> ref_seg(AB, AB) extra",
      "[10] reflex() -> refseg",
    ].join("\n");
    const report = await checkVerifiedProofNode(source);
    const issues = "issues" in report ? report.issues : report.errors;
    const codes = issues
      .filter((issue) => issue.type === 3)
      .map((issue) => issue.code);
    expect(codes).toEqual([
      "empty_step",
      "empty_reason",
      "empty_statement",
      "empty_step",
      "unclosed_step_number",
      "missing_arrow",
      "unreadable_dependencies",
      "unclosed_parenthesis",
      "trailing_text",
      "malformed_statement",
    ]);
    // The checker reports codes and structured details, never prose.
    for (const issue of issues) {
      expect(issue.details).not.toHaveProperty("message");
    }
    // Lines that are not steps the writer could still be finishing -- no
    // closed step number, a whole step missing its arrow, a statement followed
    // by more text -- are malformed and reject the proof.  The rest are
    // incomplete and skipped.
    expect(report.isCorrect).toBe(false);
    const full = await checkVerifiedReportNode(source);
    expect(full.steps.map((step) => step.status)).toEqual([
      "incomplete",
      "incomplete",
      "incomplete",
      "incomplete",
      "rejected",
      "rejected",
      "incomplete",
      "incomplete",
      "rejected",
      "incomplete",
    ]);
    expect(full.graph.unusedSteps).toEqual([]);
    const arrow = issues.find((issue) => issue.code === "missing_arrow");
    expect(arrow?.details).toMatchObject({
      reason: "reflex()",
      statement: "ref_seg(AB,AB)",
    });
  });

  test("rejects lines a step cannot contain", async () => {
    const proof = (line: string) =>
      [
        'title: "x"',
        "premises:",
        "pt: A (0, 0, t), B (1, 1, t)",
        "seg: AB",
        "-> ref_seg(AB, AB)",
        "",
        "steps:",
        "[01] reflex() -> ref_seg(AB, AB)",
        line,
      ].join("\n");
    const codes = async (line: string) => {
      const report = await checkVerifiedProofNode(proof(line));
      const issues = "issues" in report ? report.issues : report.errors;
      return {
        isCorrect: report.isCorrect,
        codes: issues.filter((i) => i.type === 3).map((i) => i.code),
      };
    };
    expect(await codes("reflex() -> ref_seg(AB, AB)")).toEqual({
      isCorrect: false,
      codes: ["missing_step_number"],
    });
    expect(await codes("[] reflex() -> ref_seg(AB, AB)")).toEqual({
      isCorrect: false,
      codes: ["invalid_step_number"],
    });
    expect(await codes("[02] reflex() -> ref_seg(AB, AB);")).toEqual({
      isCorrect: false,
      codes: ["unsupported_character"],
    });
    // An incomplete line beside a complete proof is skipped.
    expect(await codes("[02] reflex(")).toEqual({
      isCorrect: true,
      codes: ["unreadable_dependencies"],
    });
  });

  test("rejects arcs the problem does not show to be minor arcs", async () => {
    const proof = (arcs: string, premises: string[] = []) =>
      [
        'title: "x"',
        "premises:",
        "pt: O (5, 5, c), B (3, 8, tl), R (7, 8, tr), Y (8, 3, br), D (2, 3, bl), Q (4, 4, b), F (5, 7, t)",
        "circ: c_OB",
        `arc: ${arcs}`,
        "[d_1] circ_order(c_OB, B, R, Y, D)",
        ...premises,
        "[g_1] con_arc(r_OBR, r_OYD)",
        "-> con_seg(BR, YD)",
        "",
        "steps:",
        "[01] given(g_1) -> con_arc(r_OBR, r_OYD)",
        "[02] con_chords_intersect_arcs(1) -> con_seg(BR, YD)",
      ].join("\n");
    const check = async (arcs: string, premises: string[] = []) => {
      const report = await checkVerifiedProofNode(proof(arcs, premises));
      const issues = "issues" in report ? report.issues : report.errors;
      return {
        isCorrect: report.isCorrect,
        issues: issues
          .filter((i) => i.type === 11)
          .map((i) => ({ code: i.code, details: i.details })),
      };
    };
    expect(await check("r_OBR r_OYD")).toEqual({ isCorrect: true, issues: [] });
    expect(await check("r_ORB r_ODY")).toEqual({ isCorrect: true, issues: [] });
    expect(await check("r_OBR")).toEqual({
      isCorrect: false,
      issues: [{ code: "arc_not_declared", details: { arc: "r_OYD" } }],
    });
    expect(await check("r_OBR r_OYD r_QBR")).toEqual({
      isCorrect: false,
      issues: [{ code: "arc_center_not_circle", details: { arc: "r_QBR" } }],
    });
    expect(await check("r_OBR r_OYD r_OBQ")).toEqual({
      isCorrect: false,
      issues: [
        {
          code: "arc_point_not_on_circle",
          details: { arc: "r_OBQ", point: "Q" },
        },
      ],
    });
    expect(await check("r_OBR r_OYD r_OBB")).toEqual({
      isCorrect: false,
      issues: [{ code: "arc_points_not_distinct", details: { arc: "r_OBB" } }],
    });
    expect(
      await check("r_OBR r_OYD r_OBY", ["[g_2] diameter(c_OB, BY)"]),
    ).toEqual({
      isCorrect: false,
      issues: [{ code: "arc_is_diameter", details: { arc: "r_OBY" } }],
    });
  });

  test("names what the problem header is missing", async () => {
    const header = (lines: string[]) =>
      checkVerifiedProofNode(['title: "x"', "premises:", ...lines].join("\n"));
    const code = async (lines: string[]) => {
      const report = await header(lines);
      return "errors" in report ? report.errors[0].code : undefined;
    };
    const pt = "pt: A (0, 0, t), B (1, 1, t)";
    expect(await code(["-> con_seg(AB, AB)", "steps:"])).toBe(
      "missing_points_line",
    );
    expect(await code([pt, "-> con_seg(AB, AB)"])).toBe("missing_steps_line");
    expect(await code([pt, "seg: AB", "steps:"])).toBe("missing_goal");
    expect(
      await code([pt, "-> con_seg(AB, AB)", "-> con_seg(AB, AB)", "steps:"]),
    ).toBe("multiple_goals");
    expect(await code([pt, "hello", "-> con_seg(AB, AB)", "steps:"])).toBe(
      "unrecognized_line",
    );
  });

  test("the catalog describes every reason the kernel checks", () => {
    const catalog = readFileSync(
      join(__dirname, "../grammar/defs/reasons.defs.ts"),
      "utf8",
    );
    const catalogued = new Set(
      [...catalog.matchAll(/^  ([a-zA-Z0-9_]+): \{/gm)].map(
        (match) => match[1],
      ),
    );
    const kernel = readFileSync(
      join(__dirname, "../../../rocq/Ghost/CompleteChecker.v"),
      "utf8",
    );
    const checked = [...kernel.matchAll(/\("([a-z_]+)", \(\d+, \d+\)\)/g)].map(
      (match) => match[1],
    );
    expect(checked.length).toBeGreaterThan(70);
    expect(checked.filter((reason) => !catalogued.has(reason))).toEqual([]);
  });
});
