import React from "react";
import { StepEditor, StepPart } from "../../core/stepSource";
import { ProofTextItem } from "../../core/types/stepTypes";
import { ReasonField, StmtField } from "./StepFields";
import { ClearIcon, DeleteIcon, InsertIcon, StepMenu } from "./StepMenu";

export interface ProofRowsProps {
  active: string;
  items: ProofTextItem[];
  onClick: (n: string) => void;
  isCompact: boolean;
  reliesOn?: Map<string, Set<string>>;
  isTutorial?: boolean;
  /** When true, every proof step row is expanded (no reveal animation). */
  revealAll?: boolean;
  /** When given, a step's statement and reason can be edited, and the step cleared. */
  editor?: StepEditor;
  /**
   * The proof checks.  An editable proof shows Q.E.D. only then; a proof
   * that can't be edited always does.
   */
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
      const newId = `s${newIdx}`;
      this.props.onClick(newId);
    }
  };

  /** Add an empty step after the selected row. */
  private insertStep = () => {
    const active = this.props.items[this.state.idx];
    if (active) this.props.editor?.onInsertAfter(active.k);
  };

  onKeyboardPress = (event: KeyboardEvent) => {
    // Shift + Enter adds a step, even from a field: the field has already
    // taken its Enter and written the step, unless it stopped the event.
    if (event.key === "Enter" && event.shiftKey && this.props.editor) {
      event.preventDefault();
      this.insertStep();
      return;
    }
    // Arrow keys move the cursor inside a step being edited, not the row.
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
            {/* Drawn as active, so segment and arc overlines stay black. */}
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
              // Under the last step, lined up with the row's right edge.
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

interface ProofRowProps {
  isActive: boolean;
  isTutorial: boolean;
  revealed: boolean;
  item: ProofTextItem;
  i: number;
  depends: boolean;
  isCompact: boolean;
  activeIdx: number;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  editor?: StepEditor;
  /** Add an empty step after this one. */
  onInsert: () => void;
}

interface ProofRowState {
  /** The part being edited; only one at a time. */
  editing: StepPart | null;
  /** The row's menu of step actions is open. */
  menuOpen: boolean;
}

class ProofRow extends React.Component<ProofRowProps, ProofRowState> {
  state: ProofRowState = { editing: null, menuOpen: false };

  private idPrefix = "prooftext-";

  private textClr = () => {
    let css = this.props.isActive
      ? // Black, not bold: some symbols look worse in bold.
        `text-black `
      : this.props.depends
        ? `text-slate-800 `
        : `text-slate-400 `;
    return css;
  };

  private bgClr = () => {
    return this.props.item.isIncorrect
      ? "bg-red-500/10"
      : this.props.isActive
        ? "bg-blue-50"
        : this.props.depends
          ? "bg-slate-50"
          : "bg-transparent";
  };

  private numClass = (): string => {
    const inc = this.props.item.isIncorrect;
    if (this.props.isActive && inc) {
      return "bg-red-200 text-red-900 border border-red-300";
    }
    if (this.props.isActive) {
      return "bg-blue-700 text-white";
    }
    if (this.props.i > this.props.activeIdx - 2) {
      return "bg-white border-2 border-slate-500 text-slate-500";
    }
    if (this.props.depends) {
      return "bg-slate-400 text-black";
    }
    return "bg-slate-200 text-black";
  };

  /**
   * A statement or reason cell.  Clicking it on the active row opens it for
   * editing; leaving the field writes the edit back to the proof, which is
   * then checked.
   */
  private renderCell = (part: StepPart, display: React.ReactNode) => {
    const { editor, item, isActive } = this.props;
    const text = editor?.textOf(item.k);
    if (!editor || !text) return display;
    if (this.state.editing === part) {
      return part === "reason" ? (
        <ReasonField
          initial={text.reason}
          onDone={(edit) => {
            this.setState({ editing: null });
            if (edit.kind === "set") editor.onReason(item.k, edit.value);
            if (edit.kind === "clear") editor.onClearPart(item.k, "reason");
          }}
        />
      ) : (
        <StmtField
          initial={text.stmt}
          onDone={(edit) => {
            this.setState({ editing: null });
            if (edit.kind === "set") editor.onStmt(item.k, edit.value);
            if (edit.kind === "clear") editor.onClearPart(item.k, "stmt");
          }}
        />
      );
    }
    // An empty part always shows an outlined placeholder, on any row, and
    // one click opens it; a filled part opens on a click once its row is
    // selected, so a first click still just selects the row.
    const isEmpty = !text[part];
    const label = part === "stmt" ? "Statement" : "Reason";
    return (
      <div
        className={isActive || isEmpty ? "cursor-text" : ""}
        title={isActive || isEmpty ? `Edit ${label.toLowerCase()}` : ""}
        onClick={() => {
          if (isActive || isEmpty) this.setState({ editing: part });
        }}
      >
        {isEmpty ? (
          <span className="inline-block px-2 py-0.5 border border-slate-300 rounded-md text-slate-400 font-normal">
            {label}
          </span>
        ) : (
          display
        )}
      </div>
    );
  };

  /**
   * The row's "⋮" menu: shown while the row is hovered or selected, it opens
   * a menu to add a step after this one, clear this one, or delete it.
   */
  private renderMenu = () => {
    const { editor, item, isActive, i } = this.props;
    const text = editor?.textOf(item.k);
    if (!editor || !text) return null;
    const open = this.state.menuOpen;
    const isEmpty = !text.reason && !text.stmt;
    const choose = (action: () => void) => () => {
      this.setState({ menuOpen: false, editing: null });
      action();
    };
    return (
      <StepMenu
        label={`Step ${i + 1} options`}
        open={open}
        shown={isActive || open}
        onToggle={(next) => this.setState({ menuOpen: next })}
        items={[
          {
            label: "Insert step after",
            icon: <InsertIcon />,
            onSelect: choose(this.props.onInsert),
          },
          {
            label: "Clear step",
            icon: <ClearIcon />,
            disabled: isEmpty,
            onSelect: choose(() => editor.onClear(item.k)),
          },
          {
            label: "Delete step",
            icon: <DeleteIcon />,
            danger: true,
            onSelect: choose(() => editor.onDelete(item.k)),
          },
        ]}
      />
    );
  };

  render() {
    const h = this.props.isCompact ? "h-12" : "h-16";
    const fontSize = this.props.isCompact ? "text-md" : "text-lg";
    const padding = "py-2";
    const incorrectBg = this.props.item.isIncorrect ? "bg-red-500/10" : "";
    const num = (
      <div
        className={`${this.numClass()} font-bold w-8 h-8 rounded-2xl flex justify-center items-center flex-row`}
      >
        {this.props.i + 1}
      </div>
    );
    // The selected step's row is edged above and below.  Rows have no top
    // border, so the top edge is a shadow laid over the previous row's
    // bottom border, and no row moves.  Each pair below sets both edges to
    // one colour: change them together.
    const edge = !this.props.isActive
      ? "border-gray-300 border-l-slate-500"
      : this.props.item.isIncorrect
        ? "border-b-red-300 border-l-slate-500 shadow-[0_-2px_0_0_theme(colors.red.300)]"
        : "border-b-blue-300 border-l-slate-500 shadow-[0_-2px_0_0_theme(colors.blue.300)]";
    const btnStyle = ` border-b-2 border-l-4 ${edge} ml-6  w-full ${h} ${fontSize} focus:outline-none`;

    return (
      <div
        className={`flex flex-row justify-start ${h}`}
        id={this.props.isTutorial ? `${this.props.item.k}-tutorial` : ""}
      >
        {this.props.revealed ? (
          <button
            id={`${this.idPrefix}${this.props.item.k}`}
            className={btnStyle}
            onClick={this.props.onClick}
          >
            <div
              className={`${this.textClr()} ${padding}  grid grid-rows-1 grid-cols-2`}
            >
              <div className="flex flex-row justify-start gap-8 -ml-[18px] align-baseline">
                {num}
                <div></div>
              </div>
            </div>
          </button>
        ) : (
          <div
            className={`group relative flex flex-row justify-start ${h} w-full`}
          >
            <div
              id={`${this.idPrefix}${this.props.item.k}`}
              role="button"
              onClick={this.props.onClick}
              className={this.bgClr() + btnStyle + " cursor-pointer"}
            >
              <div
                className={`${this.textClr()} grid grid-rows-1 grid-cols-2 h-full`}
              >
                <div
                  className={`flex flex-row justify-start gap-8 -ml-[18px] items-center align-baseline ${padding}`}
                >
                  {num}
                  <div className="shrink min-w-0 flex-1">
                    {this.renderCell(
                      "stmt",
                      this.props.item.v(
                        this.props.isActive || this.props.depends,
                      ),
                    )}
                  </div>
                </div>
                <div
                  className={`-ml-[9px] flex flex-row justify-start align-baseline items-center ${padding} shrink`}
                  id={`reason-${this.props.i + 1}`}
                >
                  <div
                    className={`px-2 rounded-md py-1 min-w-0 ${
                      this.state.editing === "reason" ? "flex-1" : ""
                    } ${
                      this.props.isActive &&
                      this.state.editing !== "reason" &&
                      Boolean(this.props.item.reason) &&
                      this.props.item.reason !== "Given"
                        ? "border-black border-2"
                        : ""
                    }`}
                  >
                    {this.renderCell("reason", this.props.item.reason)}
                  </div>
                </div>
              </div>
            </div>
            {/* Past the row's right end, so rows are as wide as the header. */}
            <div className="absolute left-full inset-y-0 pl-1 flex">
              {this.renderMenu()}
            </div>
          </div>
        )}
      </div>
    );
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
