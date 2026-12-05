import { ProofCtx } from "geometry-object";
import React from "react";
import { Legend } from "../../core/diagramSvg/Legend";
import { AspectRatio } from "../../core/diagramSvg/svgTypes";
import { ALL_FEATURES, ProblemFeatures } from "../../problems/problems";
import { ReasonVis } from "../../theorems/reasons";
import { StepEditor } from "../../core/stepSource";
import { ProofTextItem } from "../../core/types/stepTypes";
import { getReasonFn, GIVEN_ID } from "../../theorems/utils";
import { Diagram } from "./Diagram";
import { ProofRows } from "./ProofRows";
import { QuestionCard } from "./QuestionCard";
import { ReasonText } from "./ReasonText";
import { ReliesOn, ReliesRowHeight } from "./ReliesOn";

export interface InteractiveAppPageProps {
  name: string;
  ctx: ProofCtx;
  linkedTexts: ProofTextItem[];
  reasonMap: Map<string, ReasonVis>;
  isTutorial?: boolean;
  /** When true, proof rows show every step (no reveal animation); used by ProofObjHarness */
  proofHarnessMode?: boolean;
  highlightCtx: ProofCtx;
  additionCtx: ProofCtx;
  diagramAspect: AspectRatio;
  /** When given, proof rows can edit and clear steps. */
  editor?: StepEditor;
  /** The row to open on, when it exists; "given" otherwise. */
  initialFrame?: string;
  onFrameChange?: (frame: string) => void;
  /** The problem's question, shown above the figure when it has one. */
  question?: string;
  /** The proof checks, so the question says so. */
  solved?: boolean;
  /** Which parts of the page to show; all of them when not given. */
  features?: ProblemFeatures;
}

interface InteractiveAppPageState {
  activeFrame: string;
}
export class InteractiveAppPage extends React.Component<
  InteractiveAppPageProps,
  InteractiveAppPageState
> {
  constructor(props: InteractiveAppPageProps) {
    super(props);
    const initial = props.initialFrame;
    this.state = {
      activeFrame:
        initial && props.linkedTexts.some((item) => item.k === initial)
          ? initial
          : "given",
    };
  }

  handleClick = (active: string) => {
    if (active !== this.state.activeFrame) {
      this.setState({
        activeFrame: active,
      });
      this.props.onFrameChange?.(active);
    }
  };

  render() {
    const rowsCompact = this.props.ctx.frames.length > 9;
    const features = this.props.features ?? ALL_FEATURES;
    return (
      <>
        {this.props.ctx.deps && features.reliesOn && (
          <ReliesOn
            reliesOn={this.props.ctx.deps}
            activeFrame={this.state.activeFrame}
            rowHeight={
              rowsCompact ? ReliesRowHeight.Compact : ReliesRowHeight.Normal
            }
          />
        )}
        <div className="top-0 left-0 max-w-[1800px] min-w-[1500px] font-notoSans text-slate-800 grid grid-rows-1 grid-cols-12 pl-6">
          <div
            id="canvas-container"
            className="col-start-1 col-span-5 flex flex-row flex-wrap justify-center items-start content-start mx-8 w-[700px]"
          >
            {this.props.question && (
              <QuestionCard
                question={this.props.question}
                solved={Boolean(this.props.solved)}
              />
            )}
            <Diagram
              height="auto"
              width={
                this.props.diagramAspect === AspectRatio.Landscape
                  ? "700px"
                  : "500px"
              }
              svgIdSuffix={`construction`}
              // Without the updating figure, it stays as the givens draw it.
              activeFrame={
                features.updatingDiagram ? this.state.activeFrame : GIVEN_ID
              }
              ctx={this.props.ctx}
              miniScale={false}
              isTutorial={this.props.isTutorial}
              highlightCtx={this.props.highlightCtx}
              additionCtx={this.props.additionCtx}
              diagramAspect={this.props.diagramAspect}
            />
            <div className="w-[650px] mt-2">
              <Legend />
            </div>
            {features.reasonDefinitions && (
              <div className="mt-4 mr-4 w-[650px] min-h-8">
                <ReasonText
                  activeFrame={this.state.activeFrame}
                  textFn={getReasonFn(this.props.reasonMap)}
                />
              </div>
            )}
          </div>
          <div
            id="proof-steps"
            className="col-start-7 col-span-4 w-[700px] overflow-visible z-0"
          >
            <div className="pt-8 overflow-visible">
              <ProofRows
                items={this.props.linkedTexts}
                active={this.state.activeFrame}
                onClick={this.handleClick}
                isTutorial={this.props.isTutorial}
                isCompact={rowsCompact}
                revealAll={this.props.proofHarnessMode}
                editor={this.props.editor}
                solved={this.props.solved}
              />
            </div>
          </div>
        </div>
      </>
    );
  }
}
