import { ProofObj, ProofStep, Stmt } from "checker/types/checkerTypes";
import { Obj, ParseObj, ProofContent } from "geometry-object";
import React from "react";
import { reasonFromFunction } from "../../theorems/reasons";
import { makeStepMeta } from "../../theorems/utils";
import { AspectRatio } from "../diagramSvg/svgTypes";
import { Transversal } from "../reasons/Transversal";
import { VerticalAngles } from "../reasons/VerticalAngles";
import type { StepHint } from "../reportAnnotations";
import { SVGModes } from "../types/diagramTypes";
import { LayoutProps } from "../types/layoutTypes";
import { StepMeta } from "../types/stepTypes";
import { presentationContent } from "./presentationContent";
import {
  applyPremisesObjects,
  applyStmtAdditions,
  buildCongruenceTickTracker,
} from "./proofObjDiagramAdditions";
import { stmtListToText, stmtToText } from "./proofObjText";

const normalizeStepNumber = (step: ProofStep, fallback: number): number => {
  const raw = step.stepNumber ?? "";
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

/** Wide figures (any point past x = 10) get the landscape canvas. */
export const diagramAspectFor = (proof: ProofObj): AspectRatio => {
  const maxX = Math.max(
    ...proof.premises.points.map((p) => p.pt?.[0] ?? -Infinity),
  );
  return maxX > 10 ? AspectRatio.Landscape : AspectRatio.Square;
};

export const interactiveLayoutFromProofObj = (
  proof: ProofObj,
  ctx: ProofContent,
  incorrectSteps?: Set<string>,
  /** Per step number, the 0-based reason arguments that cite the wrong kind of fact. */
  wrongDependencies?: Map<string, Set<number>>,
  /** Per step number, what the checker says the step needed. */
  stepHints?: Map<string, StepHint>,
): LayoutProps => {
  const givenSteps = proof.steps.filter((s) => s.type === "given");
  const proofSteps = proof.steps.filter((s) => s.type === "proof");
  const proveStmt =
    proof.goal ?? proof.steps.find((s) => s.type === "goal")?.statement;
  const isConRightStmt = (stmt?: Stmt): boolean =>
    stmt?.function === "con_right";

  // const isVertAngReason = (reasonFunction?: string): boolean =>
  //   (reasonFunction ?? "").toLowerCase() === "vert_ang";

  const tickTracker = buildCongruenceTickTracker(
    [
      ...givenSteps.map((s) => s.statement),
      ...proofSteps.map((s) =>
        s.statement?.function === "con_ang" && isConRightStmt(s.statement)
          ? undefined
          : s.statement,
      ),
      proveStmt,
    ],
    ctx,
  );
  const applyStmtObjects = applyStmtAdditions(tickTracker);

  const premisesSummary = (isActive: boolean) => {
    const entries: Array<(active: boolean) => JSX.Element> = [];
    if (givenSteps.length > 0) {
      entries.push(
        stmtListToText(
          givenSteps.map((s) => s.statement),
          ctx,
        ),
      );
    }
    if (entries.length === 0) return React.createElement("span", null, "");
    return React.createElement(
      "span",
      null,
      ...entries.flatMap((entry, i) => {
        if (i === 0) return [entry(isActive)];
        return [", ", entry(isActive)];
      }),
    );
  };

  const givensMeta = makeStepMeta({
    reason: reasonFromFunction("given"),
    text: premisesSummary,
    additions: ({ ctx, frame, mode }) => {
      applyPremisesObjects(ctx, frame, mode);
      givenSteps.forEach((s) =>
        applyStmtObjects(ctx, frame, mode, s.statement),
      );
    },
  });

  const provesMeta = makeStepMeta({
    reason: reasonFromFunction(),
    prevStep: givensMeta,
    text: stmtToText(proveStmt, ctx),
    additions: ({ ctx, frame }) =>
      applyStmtObjects(ctx, frame, SVGModes.Derived, proveStmt),
  });

  const stepLabelToUiIndex = new Map<number, number>();
  proofSteps.forEach((step, idx) => {
    const uiIndex = idx + 1;
    const stepLabelNumber = normalizeStepNumber(step, uiIndex);
    stepLabelToUiIndex.set(stepLabelNumber, uiIndex);
  });

  const stepMetas: StepMeta[] = [];
  proofSteps.forEach((step, idx) => {
    const currStep = idx + 1;
    const wrongArgs = step.stepNumber
      ? wrongDependencies?.get(String(parseInt(step.stepNumber, 10)))
      : undefined;
    const dependsOn =
      step.reason?.arguments
        ?.map((arg, argIndex) => {
          if (!/^\d+$/.test(arg)) return undefined;
          // setup for "?" relies on
          if (wrongArgs?.has(argIndex)) return "?";
          const stepLabelNumber = parseInt(arg, 10);
          const uiIndex = stepLabelToUiIndex.get(stepLabelNumber);
          // Future-step dependencies imply a cycle/invalid reference for this row:
          // render as a missing dependency marker on the current step instead.
          if (uiIndex !== undefined && uiIndex > currStep) return "?";
          if (uiIndex === undefined) return undefined;
          // An empty or unreadable step states nothing, so nothing relies on it.
          if (!proofSteps[uiIndex - 1]?.statement) return undefined;
          return String(uiIndex);
        })
        .filter((dep): dep is string => dep !== undefined) ?? [];

    const dependencyStatements = dependsOn
      .filter((n) => n !== "?")
      .map((n) => proofSteps[Number(n) - 1])
      .filter((depStep): depStep is ProofStep => Boolean(depStep?.statement))
      .map((depStep) => ({
        stmt: depStep.statement as Stmt,
        isRightAngleEquality: isConRightStmt(depStep.statement),
      }));

    const isGivenReason =
      (step.reason?.function ?? "").toLowerCase() === "given";
    const isRightAngleEqualityStep = isConRightStmt(step.statement);
    // Future rich Rocq reports can attach theorem-relevant diagram dependencies.
    const intSegDep = step.diagramDeps?.find(
      (d) => d.statement.function === "intersect_seg",
    );
    const transversalDeps =
      step.diagramDeps?.filter((d) => d.statement.function === "transversal") ??
      [];
    // const hasVertAngDiagramHighlight =
    //   isVertAngReason(step.reason?.function) &&
    //   intersectSegDep?.statement.arguments?.length === 3;

    const hint = step.stepNumber
      ? stepHints?.get(String(parseInt(step.stepNumber, 10)))
      : undefined;
    const hasHint = Boolean(
      hint && (hint.missing.length || hint.unestablished.length),
    );
    const prevStep = idx === 0 ? givensMeta : stepMetas[idx - 1];
    const isIncorrect = Boolean(
      step.stepNumber && incorrectSteps?.has(step.stepNumber),
    );
    const stepMeta = makeStepMeta({
      reason: reasonFromFunction(step.reason?.function),
      isIncorrect,
      prevStep,
      dependsOn: dependsOn.length > 0 ? dependsOn : undefined,
      text: stmtToText(step.statement, ctx),
      additions: ({ ctx, frame, mode }) => {
        // In its own frame, a conclusion that names the wrong objects, or
        // that its reason cannot conclude, is drawn red.
        const conclusionMode =
          (hint?.wrongConclusion || hint?.wrongStatementType) &&
          mode === SVGModes.Derived
            ? SVGModes.Inconsistent
            : mode;
        applyStmtObjects(ctx, frame, conclusionMode, step.statement, {
          isRightAngleEquality: isRightAngleEqualityStep,
        });
      },
      highlight:
        !isGivenReason &&
        (dependencyStatements.length > 0 ||
          Boolean(step.diagramDeps?.length) ||
          hasHint)
          ? ({ ctx, frame }) => {
              dependencyStatements.forEach((dep) =>
                applyStmtObjects(ctx, frame, SVGModes.ReliesOn, dep.stmt, {
                  isRightAngleEquality: dep.isRightAngleEquality,
                }),
              );

              if (intSegDep) {
                const [s1, s2, p] = intSegDep.statement.arguments.map(
                  (a) => a.v,
                );
                VerticalAngles.highlight({ ctx, frame }, s1, s2, p);
              }
              for (const dep of transversalDeps) {
                Transversal.highlight({ ctx, frame }, dep.statement);
              }
              if (hint) {
                hint.missing.forEach((stmt) =>
                  applyStmtObjects(ctx, frame, SVGModes.Inconsistent, stmt),
                );
                hint.unestablished.forEach((stmt) =>
                  applyStmtObjects(ctx, frame, SVGModes.Unestablished, stmt),
                );
              }
            }
          : undefined,
    });
    stepMetas.push(stepMeta);
  });

  return {
    name: proof.title ?? "Imported proof",
    title: proof.title ?? "Imported proof",
    // A fresh figure per layer, so each marks its own frames.
    baseContent: () => presentationContent(proof),
    givens: givensMeta,
    proves: provesMeta,
    steps: stepMetas,
    diagramAspect: AspectRatio.Square,
  };
};
