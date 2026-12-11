import { Stmt } from "checker/types/checkerTypes";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  formatObjects,
  isTyping,
  scanTokens,
  tokensText,
} from "../../core/studentSyntax/fieldTokens";
import { readStmt } from "../../core/studentSyntax/stmtWords";
import {
  CLEAR,
  FIELD_CLASS,
  FieldEdit,
  KEEP,
  useFinishOnce,
} from "./fieldEdit";
import { TokenView } from "./TokenView";

interface StmtFieldProps {
  initial: string;
  onDone: (edit: FieldEdit<Stmt>) => void;
}

const PAUSE_MS = 700;

// Firefox leaves `font` empty, so it is put together from its parts.
const inputFont = (input: HTMLInputElement | null): string => {
  if (!input) return "";
  const style = getComputedStyle(input);
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
};

const styledText = (
  text: string,
  caret: number | null,
  paused: boolean,
  font: string,
) => {
  const parts: React.ReactNode[] = [];
  let at = 0;
  scanTokens(text).forEach((token, i) => {
    parts.push(text.slice(at, token.start));
    parts.push(
      <TokenView
        key={i}
        token={token}
        typing={!paused && isTyping(token, caret)}
        atCaret={isTyping(token, caret)}
        font={font}
      />,
    );
    at = token.end;
  });
  parts.push(text.slice(at));
  return parts;
};

export const StmtField = ({ initial, onDone }: StmtFieldProps) => {
  const ref = useRef<HTMLInputElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(
    () => formatObjects(initial, null, true).text,
  );
  const [caret, setCaret] = useState<number | null>(null);
  const [paused, setPaused] = useState(true);
  const [unreadable, setUnreadable] = useState(false);
  const finish = useFinishOnce(onDone);
  const nextCaret = useRef<number | null>(null);
  const pause = useRef<number | null>(null);
  const initialText = useRef(tokensText(text));

  const clearPause = () => {
    if (pause.current !== null) window.clearTimeout(pause.current);
  };

  const alignCopy = () => {
    if (ref.current && copyRef.current)
      copyRef.current.style.transform = `translateX(${-ref.current.scrollLeft}px)`;
  };

  useEffect(() => {
    ref.current?.focus();
    ref.current?.setSelectionRange(text.length, text.length);
    setCaret(text.length);
    return clearPause;
  }, []);

  useLayoutEffect(() => {
    if (ref.current && nextCaret.current !== null) {
      ref.current.setSelectionRange(nextCaret.current, nextCaret.current);
      nextCaret.current = null;
    }
    alignCopy();
  });

  const syncCaret = () => {
    setCaret(ref.current?.selectionStart ?? null);
    alignCopy();
  };

  const update = (value: string, at: number | null, all: boolean) => {
    const formatted = formatObjects(value, at, all);
    setText(formatted.text);
    setCaret(formatted.caret);
    nextCaret.current = formatted.caret;
    return formatted.text;
  };

  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setUnreadable(false);
    setPaused(false);
    update(event.target.value, event.target.selectionStart, false);
    clearPause();
    pause.current = window.setTimeout(() => {
      pause.current = null;
      const input = ref.current;
      if (!input) return;
      setPaused(true);
      update(input.value, input.selectionStart, true);
    }, PAUSE_MS);
  };

  const commit = () => {
    clearPause();
    const words = tokensText(
      update(text, ref.current?.selectionStart ?? null, true),
    );
    setPaused(true);
    if (words === initialText.current) {
      finish(KEEP);
      return true;
    }
    if (!words.trim()) {
      finish(CLEAR);
      return true;
    }
    const stmt = readStmt(words);
    if (stmt) finish({ kind: "set", value: stmt });
    else setUnreadable(true);
    return Boolean(stmt);
  };

  return (
    <div
      className="relative w-full font-notoSerif"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="relative w-full overflow-hidden">
        <div
          ref={copyRef}
          aria-hidden
          className={`absolute inset-0 flex items-center whitespace-pre pointer-events-none ${
            unreadable ? "underline decoration-wavy decoration-red-500" : ""
          }`}
        >
          <span>{styledText(text, caret, paused, inputFont(ref.current))}</span>
        </div>
        <input
          ref={ref}
          value={text}
          spellCheck={false}
          onChange={onChange}
          onSelect={syncCaret}
          onScroll={syncCaret}
          onKeyDown={(event) => {
            // Keeps Shift + Enter from adding a step and losing the typing.
            if (event.key === "Enter" && !commit()) event.stopPropagation();
            if (event.key === "Escape") finish(KEEP);
          }}
          onBlur={commit}
          className={`${FIELD_CLASS} relative text-transparent selection:text-transparent selection:bg-blue-300/50`}
        />
      </div>
      {unreadable && (
        <div className="absolute left-0 top-full mt-1 z-50 whitespace-nowrap text-xs font-normal text-red-600 bg-white px-1 rounded">
          Couldn&apos;t read that. Try &ldquo;tri ABC = tri DEF&rdquo;.
        </div>
      )}
    </div>
  );
};
