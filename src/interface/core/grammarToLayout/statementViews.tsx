import { statementDef } from "checker/grammar/catalog";
import { Stmt } from "checker/types/checkerTypes";
import { ProofContent } from "geometry-object";
import React from "react";
import { AngleBisector } from "../reasons/AngleBisector";
import { Complementary } from "../reasons/Complementary";
import { CongruentTriangles } from "../reasons/CongruentTriangles";
import { EqualAngles } from "../reasons/EqualAngles";
import { EqualArcs } from "../reasons/EqualArcs";
import { EqualRightAngles } from "../reasons/EqualRightAngles";
import { EqualSegments } from "../reasons/EqualSegments";
import { EqualTriangles } from "../reasons/EqualTriangles";
import { InscribedAngle } from "../reasons/InscribedAngle";
import { LinearPair } from "../reasons/LinearPair";
import { Midpoint } from "../reasons/Midpoint";
import { ParallelLines } from "../reasons/ParallelLines";
import { PerpBisector } from "../reasons/PerpBisector";
import { Perpendicular } from "../reasons/Perpendicular";
import { QuadClassification } from "../reasons/QuadClassification";
import { RightAngle } from "../reasons/RightAngle";
import { SegmentBisector } from "../reasons/SegmentBisector";
import { SegmentCircleClassification } from "../reasons/SegmentCircleClassification";
import { SimilarSegments } from "../reasons/SimilarSegments";
import { SimilarTriangles } from "../reasons/SimilarTriangles";
import { Supplementary } from "../reasons/Supplementary";
import { Tangent } from "../reasons/Tangent";
import { TriangleClassification } from "../reasons/TriangleClassification";
import { SVGModes } from "../types/diagramTypes";
import { StepFocusProps } from "../types/stepTypes";

export type CongruenceTickTracker = {
  segTickByObj: Map<string, number>;
  angTickByObj: Map<string, number>;
  simSegTickByObj: Map<string, number>;
  paraTickByObj: Map<string, number>;
};

type Pair = [string, string];
type Text = (isActive: boolean) => JSX.Element;
type Ticks = (arg: number) => number | undefined;

type TickPairs = {
  tracker: keyof CongruenceTickTracker;
  object: "segment" | "angle";
  pairs: ReadonlyArray<readonly [number, number]>;
};

type StatementView = {
  text: (args: string[], name: string, ctx?: ProofContent) => Text;
  additions?: (props: StepFocusProps, args: string[], ticks: Ticks) => void;
  ticks?: TickPairs;
};

const pair = (args: string[], at = 0): Pair => [args[at], args[at + 1]];

const centerOf = (ctx: ProofContent | undefined, circle: string) =>
  ctx?.getCircle(circle)?.center.label;

const SEGMENT_PAIR: TickPairs = {
  tracker: "segTickByObj",
  object: "segment",
  pairs: [[0, 1]],
};

const equalSegments: StatementView = {
  text: (args) => EqualSegments.text(pair(args)),
  additions: (props, args, ticks) =>
    EqualSegments.additions(props, pair(args), ticks(0)),
  ticks: SEGMENT_PAIR,
};

const equalAngles: StatementView = {
  text: (args) => EqualAngles.text(pair(args)),
  additions: (props, args, ticks) =>
    EqualAngles.additions(props, pair(args), ticks(0)),
  ticks: { tracker: "angTickByObj", object: "angle", pairs: [[0, 1]] },
};

const congruentTriangles: StatementView = {
  text: (args) => EqualTriangles.text(pair(args)),
  additions: (props, args) =>
    CongruentTriangles.congruentLabel(props, pair(args)),
};

const segmentOfCircle: StatementView = {
  text: (args, name, ctx) =>
    SegmentCircleClassification.text(
      args[1],
      centerOf(ctx, args[0]) ?? args[0],
      name,
    ),
  additions: (props, args) =>
    SegmentCircleClassification.additions(props, args[1], args[0]),
};

const triangleKind: StatementView = {
  text: (args, name) => TriangleClassification.text(args[0], name),
  additions: (props, args) => TriangleClassification.additions(props, args[0]),
};

const quadKind = (kind?: string): StatementView => ({
  text: (args, name) => QuadClassification.text(args[0], kind ?? name),
  additions: (props, args) => QuadClassification.additions(props, args[0]),
});

const STATEMENT_VIEWS: Record<string, StatementView> = {
  con_seg: equalSegments,
  ref_seg: equalSegments,
  con_ang: equalAngles,
  ref_ang: equalAngles,
  con_tri: congruentTriangles,
  con_tri_ordered: congruentTriangles,
  para: {
    text: (args) => ParallelLines.text(pair(args)),
    additions: (props, args, ticks) =>
      ParallelLines.additions(props, pair(args), ticks(0)),
    ticks: { ...SEGMENT_PAIR, tracker: "paraTickByObj" },
  },
  right: {
    text: (args) => RightAngle.text(args[0]),
    additions: (props, args) => RightAngle.additions(props, args[0]),
  },
  con_right: {
    text: (args) => EqualRightAngles.text(pair(args)),
    additions: (props, args) => EqualRightAngles.additions(props, pair(args)),
  },
  midpt: {
    text: (args) => Midpoint.text(args[1], args[0]),
    additions: (props, args) => Midpoint.additions(props, args[1], args[0]),
  },
  perp: {
    text: (args) => Perpendicular.text(args[0], args[1]),
    additions: (props, args) =>
      Perpendicular.additions(props, args[0], args[1]),
  },
  ang_bisect: {
    text: (args) => AngleBisector.text(args[0], args[1]),
    additions: (props, args) =>
      AngleBisector.additions(props, args[0], args[1]),
  },
  supplementary: {
    text: (args) => Supplementary.text(pair(args)),
    additions: (props, args) => Supplementary.additions(props, pair(args)),
  },
  complementary: {
    text: (args) => Complementary.text(pair(args)),
    additions: (props, args) => Complementary.additions(props, pair(args)),
  },
  proportion: {
    text: (args) => SimilarSegments.text([args[0], args[1], args[2], args[3]]),
    additions: (props, args, ticks) => {
      SimilarSegments.additions(props, pair(args), ticks(0));
      SimilarSegments.additions(props, pair(args, 2), ticks(2));
    },
    ticks: {
      tracker: "simSegTickByObj",
      object: "segment",
      pairs: [
        [0, 1],
        [2, 3],
      ],
    },
  },
  sim_tri: {
    text: (args) => SimilarTriangles.text(pair(args)),
    additions: (props, args) =>
      SimilarTriangles.similarLabel(props, pair(args)),
  },
  con_arc: {
    text: (args) => EqualArcs.text(pair(args)),
    additions: (props, args) => EqualArcs.additions(props, pair(args)),
  },
  linear_pair: { text: (args) => LinearPair.text(pair(args)) },
  seg_bisect: {
    text: (args) => SegmentBisector.text(pair(args)),
    additions: (props, args) =>
      SegmentBisector.additions(props, pair(args), args[2]),
  },
  perp_bisector: {
    text: (args) => PerpBisector.text(pair(args)),
    additions: (props, args) =>
      PerpBisector.additions(props, pair(args), args[2]),
  },
  inscribed_angle: {
    text: (args) => InscribedAngle.text(args[0], args[1]),
    additions: (props, args) =>
      InscribedAngle.additions(props, args[0], args[1]),
  },
  tangent: {
    text: (args, _, ctx) =>
      Tangent.text(args[1], centerOf(ctx, args[0]) ?? args[0], args[2]),
    additions: (props, args) =>
      Tangent.additions(props, args[2], args[1], args[0]),
  },
  chord: segmentOfCircle,
  diameter: segmentOfCircle,
  // A radius names its outer end; the segment runs from the centre to it.
  radius: {
    text: (args, name, ctx) => {
      const center = centerOf(ctx, args[0]) ?? args[0];
      return SegmentCircleClassification.text(center + args[1], center, name);
    },
    additions: (props, args) =>
      SegmentCircleClassification.additions(
        props,
        (centerOf(props.ctx, args[0]) ?? "") + args[1],
        args[0],
      ),
  },
  isosceles: triangleKind,
  equilateral: triangleKind,
  equiangular: triangleKind,
  rectangle: quadKind(),
  parallelogram: quadKind(),
  rhombus: quadKind(),
  isos_trapezoid: quadKind(),
  isos_trapezoid_premise: quadKind("isos_trapezoid"),
  kite_premise: quadKind("kite"),
  trapezoid_premise: quadKind("trapezoid"),
};

const viewOf = (stmt: Stmt): StatementView | undefined =>
  statementDef(stmt.function)?.parameters.length === stmt.arguments.length
    ? STATEMENT_VIEWS[stmt.function]
    : undefined;

const argsOf = (stmt: Stmt) => stmt.arguments.map((a) => a.v);

const canonical = (
  ctx: ProofContent,
  object: "segment" | "angle",
  label: string,
) =>
  (object === "segment" ? ctx.getSegment(label) : ctx.getAngle(label))?.label ??
  label;

export const stmtToText =
  (stmt?: Stmt, ctx?: ProofContent): Text =>
  (isActive) => {
    if (!stmt) return <span></span>;
    const args = argsOf(stmt);
    const view = viewOf(stmt);
    if (view) return view.text(args, stmt.function, ctx)(isActive);
    return <span>{`${stmt.function}(${args.join(", ")})`}</span>;
  };

export const stmtListToText =
  (stmts: Array<Stmt | undefined>, ctx?: ProofContent): Text =>
  (isActive) => (
    <span>
      {stmts.map((stmt, i) => (
        <React.Fragment key={`stmt-${i}`}>
          {i > 0 && "; "}
          {stmtToText(stmt, ctx)(isActive)}
        </React.Fragment>
      ))}
    </span>
  );

export const buildCongruenceTickTracker = (
  stmts: Array<Stmt | undefined>,
  ctx: ProofContent,
): CongruenceTickTracker => {
  const tracker: CongruenceTickTracker = {
    segTickByObj: new Map(),
    angTickByObj: new Map(),
    simSegTickByObj: new Map(),
    paraTickByObj: new Map(),
  };
  const next = new Map<string, number>();
  stmts.forEach((stmt) => {
    const ticks = stmt && viewOf(stmt)?.ticks;
    if (!stmt || !ticks) return;
    const args = argsOf(stmt);
    const map = tracker[ticks.tracker];
    for (const [i, j] of ticks.pairs) {
      const a = canonical(ctx, ticks.object, args[i]);
      const b = canonical(ctx, ticks.object, args[j]);
      let tick = map.get(a) ?? map.get(b);
      if (tick === undefined) {
        tick = next.get(ticks.tracker) ?? 1;
        next.set(ticks.tracker, tick + 1);
      }
      map.set(a, tick);
      map.set(b, tick);
    }
  });
  return tracker;
};

export const applyStmtAdditions =
  (tracker: CongruenceTickTracker) =>
  (ctx: ProofContent, frame: string, mode: SVGModes, stmt?: Stmt) => {
    const view = stmt && viewOf(stmt);
    if (!stmt || !view?.additions) return;
    const args = argsOf(stmt);
    const ticks: Ticks = (i) =>
      view.ticks &&
      tracker[view.ticks.tracker].get(
        canonical(ctx, view.ticks.object, args[i]),
      );
    view.additions({ ctx, frame, mode }, args, ticks);
  };

export const applyPremisesObjects = (
  ctx: ProofContent,
  frame: string,
  mode: SVGModes,
) => {
  const base = ctx.getCtx();
  base.segments.forEach((s) => s.mode(frame, mode));
  base.angles.forEach((a) => a.mode(frame, mode));
  base.triangles.forEach((t) => t.mode(frame, mode));
  base.quads.forEach((q) => q.mode(frame, mode));
  base.circles.forEach((c) => c.mode(frame, mode));
};
