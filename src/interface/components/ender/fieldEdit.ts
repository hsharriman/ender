import { useRef } from "react";

export type FieldEdit<T> =
  { kind: "keep" } | { kind: "clear" } | { kind: "set"; value: T };

export const KEEP = { kind: "keep" } as const;
export const CLEAR = { kind: "clear" } as const;

export const FIELD_CLASS =
  "w-full p-0 m-0 border-0 bg-transparent [font:inherit] caret-blue-600 placeholder:text-slate-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-0";

export const useFinishOnce = <T>(onDone: (edit: FieldEdit<T>) => void) => {
  const finished = useRef(false);
  return (edit: FieldEdit<T>) => {
    if (finished.current) return;
    finished.current = true;
    onDone(edit);
  };
};
