import React, { useEffect, useRef, useState } from "react";
import {
  exactReason,
  filterReasons,
  REASON_OPTIONS,
  ReasonOption,
} from "../../core/studentSyntax/reasonOptions";
import {
  CLEAR,
  FIELD_CLASS,
  FieldEdit,
  KEEP,
  useFinishOnce,
} from "./fieldEdit";

interface ReasonFieldProps {
  initial: string;
  onDone: (edit: FieldEdit<string>) => void;
}

export const ReasonField = ({ initial, onDone }: ReasonFieldProps) => {
  const ref = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState(initial);
  const [typed, setTyped] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const finishOnce = useFinishOnce(onDone);
  const options = typed ? filterReasons(query) : [...REASON_OPTIONS];

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  useEffect(() => {
    const item = listRef.current?.children[highlight] as
      HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  const finish = (edit: FieldEdit<ReasonOption>) =>
    finishOnce(
      edit.kind === "set" ? { kind: "set", value: edit.value.names[0] } : edit,
    );

  const typedEdit = (
    pick: ReasonOption | undefined,
  ): FieldEdit<ReasonOption> =>
    !typed
      ? KEEP
      : !query.trim()
        ? initial
          ? CLEAR
          : KEEP
        : pick
          ? { kind: "set", value: pick }
          : KEEP;

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      finish(typedEdit(options[highlight]));
    } else if (event.key === "Escape") {
      finish(KEEP);
    }
  };

  return (
    <div className="relative w-full">
      <input
        ref={ref}
        value={query}
        spellCheck={false}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          setQuery(event.target.value);
          setTyped(true);
          setHighlight(0);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => finish(typedEdit(exactReason(query)))}
        className={`${FIELD_CLASS} text-inherit`}
      />
      {options.length > 0 && (
        <ul
          ref={listRef}
          className="absolute left-0 top-full mt-2 w-80 max-h-64 overflow-auto bg-white border border-slate-200 rounded-md shadow-lg z-50 py-1 text-sm font-normal text-slate-800 text-left"
        >
          {options.map((option, i) => (
            <li
              key={option.title}
              // Before the input's blur ends the edit.
              onMouseDown={(event) => {
                event.preventDefault();
                finish({ kind: "set", value: option });
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`px-3 py-1 cursor-pointer ${
                i === highlight ? "bg-blue-100" : ""
              }`}
            >
              {option.title}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
