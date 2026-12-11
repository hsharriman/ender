import { presentationToProofObj } from "checker/verified/presentationAdapter";
import { checkVerifiedReport } from "checker/verified/wasmLoader";
import { presentationContent } from "interface/core/grammarToLayout/presentationContent";
import {
  diagramAspectFor,
  interactiveLayoutFromProofObj,
} from "interface/core/grammarToLayout/proofObjLayout";
import { loadProof } from "interface/problems/proofFiles";
import { PROBLEMS } from "interface/problems/problems";
import { isGiven } from "interface/theorems/reasons";
import { stepFrameId } from "interface/theorems/utils";
import React from "react";
import { Link, NavLink } from "react-router-dom";
import ender from "../assets/ender.png";
import { StaticAppPageProps } from "../components/ender/StaticAppPage";
import { StaticDiagram } from "../components/ender/StaticDiagram";
import { AspectRatio } from "../core/diagramSvg/svgTypes";
import { staticLayout } from "../core/grammarToLayout/setupLayout";

interface ExampleEntry {
  key: string;
  proof: string;
  link: string;
  question?: string;
}

interface ExampleTile {
  title: string;
  ctx: StaticAppPageProps["ctx"];
  diagramAspect: AspectRatio;
  frame: string;
  hasMistake: boolean;
}

export interface ExamplesProps {}
export interface ExamplesState {
  tiles: Record<string, ExampleTile>;
}

const EXAMPLES: ExampleEntry[] = [
  "s1c1.txt",
  "tutorial.txt",
  "tutinc.txt",
  "s1c2.txt",
  "s1inc1.txt",
  "s1c3.txt",
  "s1inc2.txt",
  "s1inc3.txt",
  "s2c1.txt",
  "s2c2.txt",
  "s2inc1.txt",
  "s2inc2.txt",
  "overlap.txt",
  "circ_2.txt",
  "circ_1.txt",
  "rhombusOutside.txt",
].map((file) => {
  const proof = `examples/${file}`;
  return {
    key: proof,
    proof,
    link: `/ender/harness?proof=${encodeURIComponent(proof)}`,
  };
});

const QUESTIONS: ExampleEntry[] = PROBLEMS.map((problem) => ({
  key: `problem:${problem.id}`,
  proof: problem.proof,
  link: `/ender/harness?problem=${encodeURIComponent(problem.id)}`,
  question: problem.question,
}));

const buildTile = async (proofKey: string): Promise<ExampleTile> => {
  const report = await checkVerifiedReport(await loadProof(proofKey));
  if (!report.presentation) throw new Error("proof did not parse");
  const proof = presentationToProofObj(report.presentation, report.rays);
  const ctx = presentationContent(proof);
  const layout = interactiveLayoutFromProofObj(proof, ctx);
  const givens = layout.steps.filter((s) => isGiven(s.reason)).length;
  return {
    title: layout.title,
    ctx: (staticLayout(layout).props as StaticAppPageProps).ctx,
    diagramAspect: diagramAspectFor(proof),
    frame: stepFrameId(givens),
    hasMistake: report.verdict !== "accepted",
  };
};

export class Examples extends React.Component<ExamplesProps, ExamplesState> {
  state: ExamplesState = { tiles: {} };
  private unmounted = false;

  componentDidMount = () => {
    // StrictMode remounts the same instance after unmounting it.
    this.unmounted = false;
    [...EXAMPLES, ...QUESTIONS].forEach((entry) => {
      buildTile(entry.proof)
        .then((tile) => {
          if (this.unmounted) return;
          this.setState((prev) => ({
            tiles: { ...prev.tiles, [entry.key]: tile },
          }));
        })
        .catch((err) =>
          console.error(`Could not load example ${entry.proof}:`, err),
        );
    });
  };

  componentWillUnmount = () => {
    this.unmounted = true;
  };

  renderTile = (entry: ExampleEntry) => {
    const tile = this.state.tiles[entry.key];
    return (
      <Link
        key={entry.key}
        to={entry.link}
        className="m-4 w-72 min-h-72 border-2 bg-slate-50 shadow-md rounded-md flex flex-col"
      >
        <div className="w-full flex justify-between border-b-2 border-slate-500 border-dotted bg-slate-50 font-mono text-xs py-1 px-2">
          {tile?.title ?? entry.proof}
          {tile?.hasMistake && !entry.question && (
            <div className="font-mono text-orange-500 font-bold text-xs">
              {"[M]"}
            </div>
          )}
        </div>
        <div className="flex justify-center items-center w-full flex-1 flex-col">
          {tile ? (
            <StaticDiagram
              svgIdSuffix={`example-${entry.key.replace(/[^\w-]/g, "-")}`}
              width="260px"
              height="auto"
              ctx={tile.ctx}
              diagramAspect={tile.diagramAspect}
              activeFrame={tile.frame}
            />
          ) : (
            <div className="text-xs italic text-slate-400">Loading...</div>
          )}
        </div>
        {entry.question && (
          <div className="border-t border-slate-300 px-2 py-1 text-sm text-slate-700">
            {entry.question}
          </div>
        )}
      </Link>
    );
  };

  render() {
    return (
      <>
        <div
          className="sticky top-0 left-0 p-3 h-10 z-30 flex bg-gradient-to-r from-violet-500 via-30% via-blue-500"
          id="header"
        >
          <NavLink to={"/ender"} className="px-3 text-sm h-8">
            <img src={ender} className="h-12 w-auto shadow-sm" />
          </NavLink>
          <div className="text-white italic tracking-widest">Ender</div>
        </div>
        <div className="w-screen h-full bg-white p-8">
          <div className="font-notoSans font-medium text-slate-700 text-3xl border-b-2 border-slate-300 mb-2 pb-4 flex flex-row justify-start gap-4">
            Ender Proof Examples
            <div>
              <span className="font-mono text-sm text-orange-500 font-bold">
                {"[M]"}
              </span>
              <span className="text-sm italic">
                {" indicates the proof has an intentional mistake"}
              </span>
            </div>
          </div>
          <div className="flex flex-row flex-wrap">
            {EXAMPLES.map(this.renderTile)}
          </div>
          <hr className="my-8 border-t-2 border-slate-300" />
          <div className="font-notoSans font-medium text-slate-700 text-2xl mb-2">
            Questions
          </div>
          <div className="flex flex-row flex-wrap">
            {QUESTIONS.map(this.renderTile)}
          </div>
        </div>
      </>
    );
  }
}
