import { Stmt } from "checker/types/checkerTypes";
import React from "react";
import { StepEditor, StepPart } from "../../core/stepSource";
import { ProofTextItem } from "../../core/types/stepTypes";
import { FieldEdit } from "./fieldEdit";
import { ReasonField } from "./ReasonField";
import { StmtField } from "./StmtField";
import { StepMenu } from "./StepMenu";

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
  onInsert: () => void;
}

interface ProofRowState {
  editing: StepPart | null;
  menuOpen: boolean;
}

export class ProofRow extends React.Component<ProofRowProps, ProofRowState> {
  state: ProofRowState = { editing: null, menuOpen: false };

  private idPrefix = "prooftext-";

  private textClr = () => {
    let css = this.props.isActive
      ? `text-black `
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

  private renderCell = (part: StepPart, display: React.ReactNode) => {
    const { editor, item, isActive } = this.props;
    const text = editor?.textOf(item.k);
    if (!editor || !text) return display;
    if (this.state.editing === part) {
      const onDone =
        <T,>(apply: (value: T) => void) =>
        (edit: FieldEdit<T>) => {
          this.setState({ editing: null });
          if (edit.kind === "set") apply(edit.value);
          if (edit.kind === "clear") editor.onClearPart(item.k, part);
        };
      return part === "reason" ? (
        <ReasonField
          initial={text.reason}
          onDone={onDone((name: string) => editor.onReason(item.k, name))}
        />
      ) : (
        <StmtField
          initial={text.stmt}
          onDone={onDone((stmt: Stmt) => editor.onStmt(item.k, stmt))}
        />
      );
    }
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
            icon: "insert",
            onSelect: choose(this.props.onInsert),
          },
          {
            label: "Clear step",
            icon: "clear",
            disabled: isEmpty,
            onSelect: choose(() => editor.onClear(item.k)),
          },
          {
            label: "Delete step",
            icon: "delete",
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
    // The top edge is a shadow over the previous row's bottom border.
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
            <div className="absolute left-full inset-y-0 pl-1 flex">
              {this.renderMenu()}
            </div>
          </div>
        )}
      </div>
    );
  }
}
