import React from "react";
import { StepEditor } from "../../core/stepSource";
import { ProofTextItem } from "../../core/types/stepTypes";
import { stepFrameId } from "../../theorems/utils";
import { ProofRow } from "./ProofRow";

export interface ProofRowsProps {
  active: string;
  items: ProofTextItem[];
  onClick: (n: string) => void;
  isCompact: boolean;
  reliesOn?: Map<string, Set<string>>;
  isTutorial?: boolean;
  /** When true, every proof step row is expanded (no reveal animation). */
  revealAll?: boolean;
  editor?: StepEditor;
  solved?: boolean;
}

export interface ProofRowsState {
  idx: number;
  revealed: number;
}

export class ProofRows extends React.Component<ProofRowsProps, ProofRowsState> {
  private idPrefix = "prooftext-";

  constructor(props: ProofRowsProps) {
    super(props);
    const activeIdx = props.items.findIndex((item) => item.k === props.active);
    this.state = {
      idx: Math.max(0, activeIdx),
      revealed: 0,
    };
  }

  componentDidMount() {
    document.addEventListener("keydown", this.onKeyboardPress);
  }

  componentWillUnmount() {
    document.removeEventListener("keydown", this.onKeyboardPress);
  }

  private maxRevealIdx(): number {
    return Math.max(0, this.props.items.length - 2);
  }

  private effectiveRevealed(): number {
    if (this.props.revealAll) {
      return this.maxRevealIdx();
    }
    return this.state.revealed;
  }

  componentDidUpdate(prevProps: ProofRowsProps) {
    if (prevProps.items.length !== this.props.items.length) {
      const maxIdx = this.props.items.length - 1;
      if (this.state.idx > maxIdx) {
        const k = this.props.items[maxIdx]?.k;
        this.setState({
          idx: maxIdx,
          revealed: this.maxRevealIdx(),
        });
        if (k) this.props.onClick(k);
      }
    }
  }

  onReveal = () => {
    if (this.state.revealed < this.props.items.length - 2) {
      const newIdx = this.state.revealed + 1;
      this.setState({ revealed: newIdx, idx: newIdx + 1 });
      const newId = stepFrameId(newIdx);
      this.props.onClick(newId);
    }
  };

  private insertStep = () => {
    const active = this.props.items[this.state.idx];
    if (active) this.props.editor?.onInsertAfter(active.k);
  };

  onKeyboardPress = (event: KeyboardEvent) => {
    if (event.key === "Enter" && event.shiftKey && this.props.editor) {
      event.preventDefault();
      this.insertStep();
      return;
    }
    if (event.target instanceof HTMLInputElement) return;
    let newIdx = this.state.idx;
    const rev = this.effectiveRevealed();
    let reveal = this.state.idx > 0 && rev < this.props.items.length - 2;
    if (
      event.key === "ArrowDown" &&
      this.state.idx < this.props.items.length - 1
    ) {
      newIdx = this.state.idx + 1;
      reveal = this.state.idx > rev;
    } else if (event.key === "ArrowUp" && this.state.idx > 0) {
      newIdx = this.state.idx - 1;
      reveal = false;
    }
    if (newIdx !== this.state.idx && this.props.items[newIdx] !== undefined) {
      const newActive = this.props.items[newIdx].k;
      this.setState({
        idx: newIdx,
        revealed: reveal ? this.state.revealed + 1 : this.state.revealed,
      });
      this.props.onClick(newActive);
    }
  };

  onClick = (event: React.MouseEvent<HTMLElement>) => {
    const active = event.currentTarget.id.replace(this.idPrefix, "");
    if (active !== this.props.active) {
      const newIdx = this.props.items.findIndex((item) => item.k === active);
      if (newIdx === -1) {
        console.error(
          "couldn't find match in ProofRows items array for key: ",
          active,
        );
      }
      this.setState({
        idx: newIdx,
        revealed:
          newIdx - 1 > this.state.revealed ? newIdx - 1 : this.state.revealed,
      });
      this.props.onClick(active);
    }
  };

  renderPremise = (premise: string, item: ProofTextItem) => {
    return (
      <div className="flex flex-row justify-start">
        {highlightBar(this.props.active === item.k, "h-12")}
        <button
          id={`${this.idPrefix}${item.k}`}
          onClick={this.onClick}
          className="py-2 border-b-2 border-gray-300 text-md w-full h-12 ml-2 focus:outline-none"
        >
          <div className="flex flex-row justify-start gap-8 align-baseline items-baseline ml-2 border-slate-800">
            <div className="font-semibold ">{`${premise}:`} </div>
            {item.v(true)}
          </div>
        </button>
      </div>
    );
  };

  renderRow = (item: ProofTextItem, i: number) => {
    const activeItem = this.props.items[this.state.idx];
    const isActive = activeItem && item.k === activeItem.k;
    const depends = (activeItem && activeItem.dependsOn?.has(item.k)) || false;

    return (
      <ProofRow
        key={item.k}
        isActive={isActive}
        depends={depends}
        onClick={this.onClick}
        isTutorial={this.props.isTutorial || false}
        revealed={this.effectiveRevealed() < i + 1}
        item={item}
        i={i}
        activeIdx={this.state.idx}
        isCompact={this.props.isCompact}
        editor={this.props.editor}
        onInsert={this.insertStep}
      />
    );
  };

  renderRevealBounceButton = (): React.ReactNode => {
    if (
      this.props.revealAll ||
      this.state.revealed >= this.props.items.length - 2
    ) {
      return <></>;
    }
    return (
      <button
        onClick={this.onReveal}
        className="text-blue-500 animate-smallBounce"
      >
        <div
          className="animate-bounce bg-blue-500 p-2 w-10 h-10 ring-1 ring-slate-900/5 shadow-lg rounded-full flex items-center justify-center"
          id="reveal-step-btn"
        >
          <svg
            className="w-6 h-6 text-white"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path d="M19 14l-7 7m0 0l-7-7m7 7V3"></path>
          </svg>
        </div>
      </button>
    );
  };

  render() {
    if (this.props.items.length > 0) {
      // first 2 rows are "given" and "prove"
      const given = this.props.items[0];
      const prove = this.props.items[1];
      return (
        <>
          {this.renderPremise("Given", given)}
          {this.renderPremise("Prove", prove)}
          <div className="h-8"></div>
          <div className="py-2 border-b-2 border-gray-300 grid grid-rows-1 grid-cols-2 text-lg font-bold ml-6">
            <div className="flex flex-row justify-start gap-8 ml-2 align-baseline">
              <div className="opacity-0">0</div>
              <div>Statement</div>
            </div>
            <div className="flex flex-row justify-between align-baseline">
              <div>Reason</div>
            </div>
          </div>
          {this.props.items.slice(2).map((item, i) => this.renderRow(item, i))}
          {this.props.editor &&
            !this.props.solved &&
            this.props.items.length > 2 &&
            this.state.idx === this.props.items.length - 1 && (
              <div className="w-full mt-1 text-right text-xs text-slate-400">
                Press Shift + Enter to add a step
              </div>
            )}
          {(!this.props.editor || this.props.solved) && (
            <div className="w-full mt-4 text-right font-semibold text-base tracking-wide text-slate-800">
              <div>Q.E.D.</div>
            </div>
          )}
          <div className="w-full flex justify-center">
            <div id="reveal-btn-container">
              {this.renderRevealBounceButton()}
            </div>
          </div>
        </>
      );
    }
    return <></>;
  }
}

const highlightBar = (active: boolean, h: string) => {
  return (
    <div
      id="active-bar"
      className={`w-[10px] ${h} transition-all ease-in-out duration-300 ${
        active
          ? "border-l-[10px] border-double border-blue-500"
          : "border-l-[10px] border-double border-transparent"
      }`}
    ></div>
  );
};
