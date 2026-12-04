/**
 * The problems students are given: which proof each one opens, the question
 * shown above its figure, and which parts of the interface it turns on.
 * A proof with no entry here opens with every feature on and no question.
 */

/** The parts of the interface a problem can turn off. */
export type ProblemFeatures = {
  /** Under the figure, the definition of the selected step's reason. */
  reasonDefinitions: boolean;
  /** The arrows from a step to the steps it relies on. */
  reliesOn: boolean;
  /**
   * The figure redrawn for the selected step.  Off, the figure stays as the
   * givens draw it, with their tick marks, whatever step is selected.
   */
  updatingDiagram: boolean;
};

export type Problem = {
  id: string;
  /** The proof file, under `src/checker/proofs/`, e.g. `examples/s1c1.txt`. */
  proof: string;
  /** Shown above the figure. */
  question: string;
  features: ProblemFeatures;
};

export const ALL_FEATURES: ProblemFeatures = {
  reasonDefinitions: true,
  reliesOn: true,
  updatingDiagram: true,
};

export const PROBLEMS: readonly Problem[] = [
  {
    id: "tutempty",
    proof: "fill_in_questions/tut_incomplete.txt",
    question: "Complete the proof that triangles ABC and ADC are congruent.",
    features: {
      reasonDefinitions: true,
      reliesOn: true,
      updatingDiagram: true,
    },
  },
  {
    id: "s1c1",
    proof: "fill_in_questions/s1c1incomplete.txt",
    question: "Finish the proof that AC is parallel to BD.",
    features: {
      reasonDefinitions: true,
      reliesOn: false,
      updatingDiagram: false,
    },
  },
  {
    id: "s1c2",
    proof: "fill_in_questions/s2c2incomplete.txt",
    question: "Finish the proof by filling in all the missing reasons.",
    features: {
      reasonDefinitions: true,
      reliesOn: true,
      updatingDiagram: true,
    },
  },
];

/** The problem that opens `proof`, if one does. */
export const problemFor = (proof: string): Problem | undefined =>
  PROBLEMS.find((p) => p.proof === proof);

/** The problem named `id`, if there is one. */
export const problemById = (id: string): Problem | undefined =>
  PROBLEMS.find((p) => p.id === id);
