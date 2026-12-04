/**
 * The fields a student edits a proof row with: a reason picked by title, and
 * a statement typed in words ("tri ABC = tri DEF").  Both look like text on
 * the row itself.
 */
import { Stmt } from "checker/types/checkerTypes";
import { Obj } from "geometry-object";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  FieldToken,
  formatObjects,
  isTyping,
  scanTokens,
  tokensText,
} from "../../core/studentSyntax/fieldTokens";
import {
  exactReason,
  filterReasons,
  REASON_OPTIONS,
  ReasonOption,
} from "../../core/studentSyntax/reasonOptions";
import { readStmt } from "../../core/studentSyntax/stmtWords";

const FIELD_CLASS =
  "w-full p-0 m-0 border-0 bg-transparent [font:inherit] text-inherit caret-blue-600 placeholder:text-slate-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-0";

/** Focus a field and select its text once it appears. */
const useFocusOnMount = () => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return ref;
};

interface ReasonFieldProps {
  /** The current reason's title, or "". */
  initial: string;
  /** Called once: the picked reason's name, or null to keep the reason. */
  onDone: (name: string | null) => void;
}

/** A reason typed by title, short name, or alias, picked from a list. */
export const ReasonField = ({ initial, onDone }: ReasonFieldProps) => {
  const ref = useFocusOnMount();
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState(initial);
  // Until the student types, the whole list shows, not just the current reason.
  const [typed, setTyped] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const finished = useRef(false);
  const options = typed ? filterReasons(query) : [...REASON_OPTIONS];

  useEffect(() => {
    const item = listRef.current?.children[highlight] as
      | HTMLElement
      | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  const finish = (option: ReasonOption | undefined) => {
    if (finished.current) return;
    finished.current = true;
    onDone(option?.names[0] ?? null);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      finish(typed ? options[highlight] : undefined);
    } else if (event.key === "Escape") {
      finish(undefined);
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
        onBlur={() => finish(typed ? exactReason(query) : undefined)}
        className={FIELD_CLASS}
      />
      {options.length > 0 && (
        <ul
          ref={listRef}
          className="absolute left-0 top-full mt-2 w-80 max-h-64 overflow-auto bg-white border border-slate-200 rounded-md shadow-lg z-50 py-1 text-sm font-normal text-slate-800 text-left"
        >
          {options.map((option, i) => (
            <li
              key={option.title}
              // Pick before the field's blur ends the edit.
              onMouseDown={(event) => {
                event.preventDefault();
                finish(option);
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

interface StmtFieldProps {
  /** The current statement in the student's words, or "". */
  initial: string;
  /** Called once: the statement read, or null to keep the statement. */
  onDone: (stmt: Stmt | null) => void;
}

/** The statement input: its own letters are hidden, so the copy under it shows. */
const STMT_INPUT_CLASS =
  "relative w-full p-0 m-0 border-0 bg-transparent [font:inherit] text-transparent caret-blue-600 placeholder:text-slate-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-0";

/** How long typing must stop before the object being typed is finished. */
const PAUSE_MS = 700;

/**
 * Bold drawn as a stroke round the letters: real bold is wider, and the
 * styled copy must keep every letter where the input has it.
 */
const STROKE_BOLD: React.CSSProperties = { WebkitTextStroke: "0.6px" };

/** A token as the styled copy draws it. */
/** An element's font as a canvas reads it (Firefox leaves `font` empty). */
const inputFont = (input: HTMLInputElement | null): string => {
  if (!input) return "";
  const style = getComputedStyle(input);
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
};

/** How wide `text` is in `font`, measured once per pair. */
const textWidth = (() => {
  const cache = new Map<string, number>();
  let context: CanvasRenderingContext2D | null = null;
  return (text: string, font: string): number => {
    const key = `${font}|${text}`;
    if (!cache.has(key)) {
      context ??= document.createElement("canvas").getContext("2d");
      if (!context) return 0;
      context.font = font;
      cache.set(key, context.measureText(text).width);
    }
    return cache.get(key)!;
  };
})();

const TokenView = ({
  token,
  typing,
  atCaret,
  font,
}: {
  token: FieldToken;
  /** Being typed and not paused: a bad object is not yet marked. */
  typing: boolean;
  /** The cursor is on it: an arc shows as written, to edit. */
  atCaret: boolean;
  /** The input's font, to size a finished arc to the text it stands for. */
  font: string;
}) => {
  if (token.kind === "object" && token.object.type === Obj.Arc && !atCaret) {
    // The arc OAB is drawn as the rows draw it, AB under a curve, in a box
    // as wide as the hidden text it stands for so the letters after it
    // still line up.
    return (
      <span
        className="inline-block text-center"
        style={{ width: textWidth(token.source, font) }}
      >
        <span
          className="inline-block text-blue-700 border-t-2 border-blue-700"
          style={{
            ...STROKE_BOLD,
            borderRadius: "50% 50% 0 0 / 6px 6px 0 0",
          }}
        >
          {token.object.v.slice(1)}
        </span>
      </span>
    );
  }
  if (token.kind === "object") {
    const overline = token.object.type === Obj.Segment;
    return (
      <span
        className={`text-blue-700 ${overline ? "border-t-2 border-blue-700" : ""}`}
        style={STROKE_BOLD}
      >
        {token.source}
      </span>
    );
  }
  if (token.kind === "badObject" && !typing)
    return (
      <span className="underline decoration-wavy decoration-red-500">
        {token.source}
      </span>
    );
  return <>{token.source}</>;
};

/**
 * The text with each token styled, keeping the spaces between them as typed
 * so every letter lines up with the input above it.
 */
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

/**
 * A statement typed in words, in one ordinary text field: the cursor,
 * selection, and keys all work as in any field.  Each object is rewritten
 * to its symbol once it is finished (the cursor moves off it, or typing
 * pauses), so "tri ABC" becomes △ABC.  Objects that read are bold blue;
 * objects that do not are underlined in red.  The colours come from a copy
 * of the text drawn under the field, whose own letters are transparent.  A
 * statement that does not read stays in the field, marked, until it does or
 * the student presses Escape.
 */
export const StmtField = ({ initial, onDone }: StmtFieldProps) => {
  const ref = useRef<HTMLInputElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(
    () => formatObjects(initial, null, true).text,
  );
  const [caret, setCaret] = useState<number | null>(null);
  /** Typing has paused, so the object at the cursor counts as finished. */
  const [paused, setPaused] = useState(true);
  const [unreadable, setUnreadable] = useState(false);
  const finished = useRef(false);
  const nextCaret = useRef<number | null>(null);
  const pause = useRef<number | null>(null);
  const initialText = useRef(tokensText(text));

  useEffect(() => {
    const input = ref.current;
    input?.focus();
    input?.setSelectionRange(text.length, text.length);
    setCaret(text.length);
    return () => {
      if (pause.current !== null) window.clearTimeout(pause.current);
    };
    // Only when the field opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After a rewrite, put the cursor back where it belongs, and keep the
  // styled copy scrolled with the field.
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    if (nextCaret.current !== null) {
      input.setSelectionRange(nextCaret.current, nextCaret.current);
      nextCaret.current = null;
    }
    if (copyRef.current)
      copyRef.current.style.transform = `translateX(${-input.scrollLeft}px)`;
  });

  const syncCaret = () => {
    const input = ref.current;
    if (!input) return;
    setCaret(input.selectionStart);
    if (copyRef.current)
      copyRef.current.style.transform = `translateX(${-input.scrollLeft}px)`;
  };

  const finish = (stmt: Stmt | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(stmt);
  };

  /** Rewrite finished objects in `value`, keeping the cursor in place. */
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
    if (pause.current !== null) window.clearTimeout(pause.current);
    pause.current = window.setTimeout(() => {
      pause.current = null;
      const input = ref.current;
      if (!input) return;
      setPaused(true);
      update(input.value, input.selectionStart, true);
    }, PAUSE_MS);
  };

  const commit = () => {
    if (pause.current !== null) window.clearTimeout(pause.current);
    const done = update(text, ref.current?.selectionStart ?? null, true);
    setPaused(true);
    const words = tokensText(done);
    if (!words.trim() || words === initialText.current) return finish(null);
    const stmt = readStmt(words);
    if (stmt) finish(stmt);
    else setUnreadable(true);
  };

  return (
    <div
      className="relative w-full"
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
            if (event.key === "Enter") commit();
            if (event.key === "Escape") finish(null);
          }}
          onBlur={commit}
          className={STMT_INPUT_CLASS}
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
