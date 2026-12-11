import { Obj } from "geometry-object";
import { strs } from "../geometryText";

export const OBJECT_WORDS: Record<string, readonly string[]> = {
  [Obj.Point]: ["point", "pt"],
  [Obj.Segment]: ["seg", "segment", "line", "s"],
  [Obj.Angle]: ["angle", "ang", "a", strs.angle],
  [Obj.Triangle]: ["tri", "triangle", "t", strs.triangle],
  [Obj.Quadrilateral]: ["quad", "quadrilateral", "q"],
  [Obj.Circle]: ["circle", "circ", "c", strs.circle],
  [Obj.Arc]: ["arc", "r"],
};

export const OBJECT_SYMBOLS: Record<string, string> = {
  [Obj.Point]: "",
  [Obj.Segment]: "",
  [Obj.Angle]: strs.angle,
  [Obj.Triangle]: strs.triangle,
  [Obj.Quadrilateral]: "□",
  [Obj.Circle]: strs.circle,
  [Obj.Arc]: "⌒",
};

const STAND_INS: Record<string, readonly string[]> = {
  [strs.angle]: ["<"],
  [strs.congruent]: ["="],
  [strs.parallel]: ["||"],
  [strs.similar]: ["~"],
};

export const withStandIns = (words: readonly string[]): string[] =>
  words.flatMap((word) => [word, ...(STAND_INS[word] ?? [])]);

export const BARE_OBJECTS: Record<number, string> = {
  1: Obj.Point,
  2: Obj.Segment,
};

export const WORDS = {
  cong: [
    strs.congruent,
    "is congruent to",
    "congruent to",
    "congruent",
    "cong",
    "con",
  ],
  para: [strs.parallel, "is parallel to", "parallel to", "parallel", "para"],
  perp: [
    strs.perpendicular,
    "is perpendicular to",
    "perpendicular to",
    "perpendicular",
    "perp",
  ],
  sim: [strs.similar, "is similar to", "similar to", "similar", "sim"],
  is: ["is", ""],
  are: ["are", ""],
  and: ["and", ""],
  a: ["", "a", "an"],
  the: ["", "the"],
  of: ["of", ""],
  at: ["at", ""],
  right: ["right", "rt"],
  midpoint: [
    "midpoint",
    "midpt",
    "mid",
    "is midpoint of",
    "is the midpoint of",
    "midpoint of",
    "midpt of",
    "mid of",
  ],
  bisects: ["bisects", "bisect"],
  bisector: [
    "bisector",
    "bisects",
    "bisect",
    "is the bisector of",
    "is bisector of",
    "is bisect of",
  ],
  perpBisector: [
    "perpendicular bisector",
    "perp bisector",
    "perpendicular bisects",
    "perp bisects",
  ],
  supplementary: ["supplementary", "supp"],
  complementary: ["complementary", "comp"],
  linearPair: ["linear pair", "linear"],
  isosceles: ["isosceles", "isos"],
  equilateral: ["equilateral", "equilat"],
  equiangular: ["equiangular", "equiang"],
  parallelogram: ["parallelogram", "pgram"],
  isosTrapezoid: ["isosceles trapezoid", "isos trapezoid", "isos trap"],
  tangent: ["tangent", "tan"],
} as const;

export type StmtPattern = {
  stmt: string;
  patterns: readonly string[];
  sameObjects?: boolean;
};

export const STMT_PATTERNS: readonly StmtPattern[] = [
  { stmt: "ref_seg", patterns: ["{1} [cong] {2}"], sameObjects: true },
  { stmt: "ref_ang", patterns: ["{1} [cong] {2}"], sameObjects: true },
  {
    stmt: "con_right",
    patterns: [
      "[right] {1} [cong] [right] {2}",
      "{1} [cong] {2} [are] [right] angles",
    ],
  },
  {
    stmt: "con_seg",
    patterns: ["{1} [cong] {2}", "{1} and {2} [are] congruent"],
  },
  {
    stmt: "con_ang",
    patterns: ["{1} [cong] {2}", "{1} and {2} [are] congruent"],
  },
  {
    stmt: "con_tri",
    patterns: ["{1} [cong] {2}", "{1} and {2} [are] congruent"],
  },
  { stmt: "sim_tri", patterns: ["{1} [sim] {2}", "{1} and {2} [are] similar"] },
  { stmt: "para", patterns: ["{1} [para] {2}"] },
  {
    stmt: "perp_bisector",
    patterns: ["{1} [is] [the] [perpBisector] [of] {2} [at] {3}"],
  },
  { stmt: "perp", patterns: ["{1} [perp] {2} [at] {3}"] },
  {
    stmt: "right",
    patterns: [
      "{1} is a right angle",
      "{1} [is] [right]",
      "[right] {1}",
      "{1} = 90",
      "{1} = 90°",
    ],
  },
  {
    stmt: "midpt",
    patterns: [
      "{2} [is] [the] [midpoint] of {1}",
      "[the] [midpoint] of {1} [is] {2}",
      "{2} [midpoint] {1}",
    ],
  },
  {
    stmt: "seg_bisect",
    patterns: ["{1} [bisects] {2} [at] {3}"],
  },
  {
    stmt: "ang_bisect",
    patterns: [
      "{2} [bisects] {1}",
      "{2} [is] [the] [a] angle [bisector] [of] {1}",
      "{2} [is] [the] [a] [bisector] of {1}",
    ],
  },
  {
    stmt: "isos_trapezoid",
    patterns: ["{1} [is] [a] [isosTrapezoid]", "[isosTrapezoid] {1}"],
  },
  {
    stmt: "isosceles",
    patterns: ["{1} [is] [a] [isosceles]", "[isosceles] {1}"],
  },
  {
    stmt: "equilateral",
    patterns: ["{1} [is] [a] [equilateral]", "[equilateral] {1}"],
  },
  {
    stmt: "equiangular",
    patterns: ["{1} [is] [a] [equiangular]", "[equiangular] {1}"],
  },
  {
    stmt: "rectangle",
    patterns: ["{1} [is] [a] rectangle", "rectangle {1}"],
  },
  {
    stmt: "rhombus",
    patterns: ["{1} [is] [a] rhombus", "rhombus {1}"],
  },
  {
    stmt: "parallelogram",
    patterns: ["{1} [is] [a] [parallelogram]", "[parallelogram] {1}"],
  },
  { stmt: "proportion", patterns: ["{1} / {2} = {3} / {4}"] },
  {
    stmt: "supplementary",
    patterns: [
      "{1} and {2} [are] [supplementary]",
      "[supplementary] {1} [and] {2}",
    ],
  },
  {
    stmt: "complementary",
    patterns: [
      "{1} and {2} [are] [complementary]",
      "[complementary] {1} [and] {2}",
    ],
  },
  {
    stmt: "linear_pair",
    patterns: [
      "{1} and {2} [are] [a] [linearPair]",
      "[linearPair] {1} [and] {2}",
    ],
  },
  {
    stmt: "circumcenter",
    patterns: ["{1} [is] [the] circumcenter of {2}"],
  },
  { stmt: "incenter", patterns: ["{1} [is] [the] incenter of {2}"] },
  {
    stmt: "tangent",
    patterns: ["{2} [is] [tangent] to {1} [at] {3}"],
  },
  { stmt: "chord", patterns: ["{2} [is] [a] chord of {1}"] },
  { stmt: "diameter", patterns: ["{2} [is] [a] diameter of {1}"] },
  { stmt: "radius", patterns: ["{2} [is] on {1}", "radius of {1} to {2}"] },
  {
    stmt: "inscribed_angle",
    patterns: [
      "{2} [is] inscribed in {1}",
      "{2} [is] [a] inscribed angle of {1}",
    ],
  },
  {
    stmt: "center_on_line",
    patterns: [
      "[the] center of {1} [is] on {2}",
      "{2} passes through [the] center of {1}",
    ],
  },
];

export const REASON_ALIASES: Record<string, readonly string[]> = {
  sas: ["side angle side"],
  sss: ["side side side"],
  asa: ["angle side angle"],
  aas: ["angle angle side"],
  rhl: ["right hypotenuse leg", "hl", "hypotenuse leg"],
  cpctc: ["corresponding parts of congruent triangles"],
  castc: ["corresponding angles of similar triangles"],
  reflex: ["reflexive", "same", "shared side", "shared angle"],
  vert_ang: ["vertical angles"],
  altint: ["alternate interior angles", "alt int"],
  altint_conv: ["alternate interior angles converse", "alt int converse"],
  altext: ["alternate exterior angles", "alt ext"],
  altext_conv: ["alternate exterior angles converse", "alt ext converse"],
  sameside_ang: ["same side interior", "consecutive interior angles"],
  corresp_ang: ["corresponding angles"],
  def_midpt: ["midpoint"],
  def_perp: ["perpendicular"],
  def_ang_bisect: ["angle bisector"],
  def_linear_pair: ["linear pair"],
  aa_sim: ["angle angle similarity"],
  sss_sim: ["side side side similarity"],
  sas_sim: ["side angle side similarity"],
  base_angle: ["isosceles triangle theorem", "base angles"],
  third_angle: ["third angles"],
  con_seg_transitive: ["transitive"],
  con_ang_transitive: ["transitive"],
  con_tri_transitive: ["transitive"],
  para_transitive: ["transitive parallel"],
  sim_tri_transitive: ["transitive similar"],
};
