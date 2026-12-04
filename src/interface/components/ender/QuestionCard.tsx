import { NavLink } from "react-router-dom";

interface QuestionCardProps {
  /** The problem's question, from `problems.ts`. */
  question: string;
  /** The proof checks: say so, and offer to move on. */
  solved: boolean;
}

/** The question a proof answers, shown above its figure. */
export const QuestionCard = ({ question, solved }: QuestionCardProps) => (
  <div className="w-[650px] mt-8 mb-4 p-4 rounded-lg border border-blue-500 bg-white">
    <div className="text-lg">{`Question: ${question}`}</div>
    {solved && (
      <div className="mt-3 flex items-center justify-between gap-4 rounded-md border border-green-200 bg-green-50 px-3 py-2">
        <span className="font-semibold text-green-800">
          Good job, the proof is correct!
        </span>
        {/* Back to the examples for now. */}
        <NavLink
          to="/ender"
          className="px-3 py-1 rounded-md bg-green-600 text-white text-sm"
        >
          Continue
        </NavLink>
      </div>
    )}
  </div>
);
