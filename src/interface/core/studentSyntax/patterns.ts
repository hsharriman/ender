/**
 * What a student may type for a statement or a reason in the proof rows.
 * Students never see the proof grammar: these tables say how their words map
 * onto it.  Everything here is interface vocabulary, not checking; the
 * checker decides whether what a student wrote is right.
 *
 * Edit freely:
 * - The first entry of every list is the one shown back to the student, when
 *   a statement they wrote is put back in the field to edit.
 * - Matching ignores case and extra spaces.
 * - Point letters are always single letters; "tri abc" reads as triangle ABC.
 * - In the statement field, each object turns into its symbol once it is
 *   typed (the cursor moves off it, or typing pauses): "tri ABC" becomes
 *   △ABC.  See `OBJECT_SYMBOLS`.
 */
import { Obj } from "geometry-object";

/**
 * The words that introduce each kind of object, as in "tri ABC" or
 * "angle ABC".  A word must be followed by a space or `_` before the points
 * ("t ABC", "t_ABC"); a symbol need not be ("△ABC").  Points after a word
 * may be lower case ("a cam") unless they spell a word the patterns below
 * use ("a right" stays words).  A point may also be written with its letter
 * alone.
 */
export const OBJECT_WORDS: Record<string, readonly string[]> = {
  [Obj.Point]: ["point", "pt"],
  [Obj.Segment]: ["seg", "segment", "line", "s"],
  [Obj.Angle]: ["angle", "ang", "a", "∠"],
  [Obj.Triangle]: ["tri", "triangle", "t", "△"],
  [Obj.Quadrilateral]: ["quad", "quadrilateral", "q"],
  [Obj.Circle]: ["circle", "circ", "c", "⊙"],
  [Obj.Arc]: ["arc", "r"],
};

/**
 * What the statement field rewrites each finished object to: its symbol,
 * then its points ("tri ABC" becomes "△ABC").  "" leaves the points alone:
 * points and segments are written with their letters only, and a segment
 * is drawn with a line over it.  An arc keeps its symbol in the text, but
 * is drawn as the rows draw it, its end points under a curve (arc OAB as
 * AB), except while the cursor is on it.  Each symbol is also accepted
 * when typed.
 */
export const OBJECT_SYMBOLS: Record<string, string> = {
  [Obj.Point]: "",
  [Obj.Segment]: "",
  [Obj.Angle]: "∠",
  [Obj.Triangle]: "△",
  [Obj.Quadrilateral]: "□",
  [Obj.Circle]: "⊙",
  [Obj.Arc]: "⌒",
};

/**
 * Objects written with capital letters alone, by how many letters: "M" is a
 * point and "AB" a segment.  Other kinds need their word ("tri ABC"), since
 * "ABC" alone could be an angle or a triangle.
 */
export const BARE_OBJECTS: Record<number, string> = {
  1: Obj.Point,
  2: Obj.Segment,
};

/**
 * Interchangeable words and phrases, used in patterns as `[name]`.  A list
 * whose first entry is "" makes the word optional and shown as nothing.
 */
export const WORDS = {
  cong: [
    "≅",
    "=",
    "is congruent to",
    "congruent to",
    "congruent",
    "cong",
    "con",
  ],
  para: ["∥", "||", "is parallel to", "parallel to", "parallel", "para"],
  perp: [
    "⊥",
    "is perpendicular to",
    "perpendicular to",
    "perpendicular",
    "perp",
  ],
  sim: ["~", "is similar to", "similar to", "similar", "sim"],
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

/** One statement the student may write, and the ways to write it. */
export type StmtPattern = {
  /** The statement in `stmts.defs.ts`; its parameters give each slot's kind. */
  stmt: string;
  /**
   * `{1}`, `{2}`, ... are the statement's parameters in order, each written
   * as its object ("tri ABC"); `[name]` is any entry of `WORDS[name]`; any
   * other text is matched as written.  The first pattern is the one shown.
   */
  patterns: readonly string[];
  /** Only when every object is the same one, as in "seg AB = seg AB". */
  sameObjects?: boolean;
};

/**
 * Statements a student may conclude, tried in order: the first whose pattern
 * matches wins, so the narrower reading of a phrase comes first.
 */
export const STMT_PATTERNS: readonly StmtPattern[] = [
  // "seg AB = seg AB" is the reflexive statement, not a congruence.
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

/**
 * Other names a student may type for a reason, besides its title and its
 * short name (`ang_bisect` may be typed "ang bisect").  Keyed by the
 * reason's name in `reasons.defs.ts`.
 */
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
