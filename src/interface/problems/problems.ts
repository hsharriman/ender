export type ProblemFeatures = {
  reasonDefinitions: boolean;
  reliesOn: boolean;
  updatingDiagram: boolean;
};

export type Problem = {
  id: string;
  proof: string;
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

export const problemFor = (proof: string): Problem | undefined =>
  PROBLEMS.find((p) => p.proof === proof);

export const problemById = (id: string): Problem | undefined =>
  PROBLEMS.find((p) => p.id === id);
