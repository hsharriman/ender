import { ProofContent } from "geometry-object";
import { SVGModes } from "../core/types/diagramTypes";
import { StepFocusProps, StepMeta, StepProps } from "../core/types/stepTypes";
import { reasonFromFunction, ReasonVis } from "./reasons";

export const GIVEN_ID = "given";
export const PROVE_ID = "prove";

export const stepFrameId = (row: number | string) => `s${row}`;

export const stepRowOf = (frame: string): number | undefined => {
  const match = frame.match(/^s(\d+)$/);
  return match ? Number(match[1]) : undefined;
};

export const getReasonFn =
  (reasonMap: Map<string, ReasonVis>) => (activeFrame: string) =>
    reasonMap.get(activeFrame) ?? reasonFromFunction();

export const makeStepMeta = (meta: Partial<StepMeta>): StepMeta => {
  const defaultStaticText = () => <></>;
  const defaultAdditions = (props: StepFocusProps) => {};
  const defaultText: (isActive: boolean) => JSX.Element = (
    isActive: boolean,
  ) => <></>;
  const defaultUnfocused = (props: StepProps) => {
    if (meta.prevStep) {
      meta.prevStep.additions({
        ctx: props.ctx,
        frame: props.frame,
        mode: SVGModes.Unfocused,
      });
      meta.prevStep.unfocused(props);
    }
  };
  const diagram = (ctx: ProofContent, frame: string, prevStep?: StepMeta) => {
    const additionProps = {
      ctx,
      frame,
      mode: SVGModes.Default,
    };
    meta.unfocused
      ? meta.unfocused({ ctx, frame })
      : defaultUnfocused({ ctx, frame });
    meta.additions
      ? meta.additions(additionProps)
      : defaultAdditions(additionProps);
  };

  return {
    reason: meta.reason || reasonFromFunction(),
    dependsOn: meta.dependsOn,
    isIncorrect: meta.isIncorrect,
    unfocused: meta.unfocused || defaultUnfocused,
    diagram,
    text: meta.text || defaultText,
    staticText: meta.text ? () => meta.text!(true) : defaultStaticText,
    additions: meta.additions || defaultAdditions,
    highlight: meta.highlight,
  };
};
