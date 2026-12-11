import { Obj } from "geometry-object";
import React from "react";
import {
  angleStr,
  arcStr,
  circleStr,
  resizedStrs,
  segmentStr,
  strs,
  triangleStr,
} from "../../core/geometryText";
import {
  FieldToken,
  objectSymbolText,
} from "../../core/studentSyntax/fieldTokens";

const OBJECT_BORDER = "border-blue-700";

// A stroke rather than bold, which is wider and would misalign the copy.
const STROKE_BOLD: React.CSSProperties = { WebkitTextStroke: "0.6px" };

const RELATION_SYMBOLS: Record<string, React.ReactNode> = {
  [strs.congruent]: resizedStrs.congruent,
  [strs.parallel]: React.cloneElement(
    resizedStrs.parallel as React.ReactElement,
    {},
    strs.parallel,
  ),
  [strs.perpendicular]: resizedStrs.perpendicular,
  [strs.similar]: resizedStrs.similar,
};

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

const objectText = (type: Obj, v: string): React.ReactNode => {
  switch (type) {
    case Obj.Segment:
      return segmentStr(v, true, OBJECT_BORDER);
    case Obj.Arc:
      return arcStr(v.slice(1), true, OBJECT_BORDER);
    case Obj.Angle:
      return angleStr(v);
    case Obj.Triangle:
      return triangleStr(v);
    case Obj.Circle:
      return circleStr(v);
    default:
      return null;
  }
};

interface TokenViewProps {
  token: FieldToken;
  typing: boolean;
  atCaret: boolean;
  font: string;
}

export const TokenView = ({ token, typing, atCaret, font }: TokenViewProps) => {
  const boxed = (node: React.ReactNode) => (
    <span
      className="inline-flex justify-center whitespace-nowrap"
      style={{ width: textWidth(token.source, font) }}
    >
      {node}
    </span>
  );
  if (token.kind === "object") {
    const asTyped =
      atCaret &&
      (token.object.type === Obj.Arc ||
        token.source !== objectSymbolText(token.object));
    const drawn = asTyped
      ? null
      : objectText(token.object.type, token.object.v);
    return (
      <span className="text-blue-700" style={STROKE_BOLD}>
        {drawn === null ? token.source : boxed(drawn)}
      </span>
    );
  }
  if (token.kind === "badObject" && !typing)
    return (
      <span className="underline decoration-wavy decoration-red-500">
        {token.source}
      </span>
    );
  const symbol = RELATION_SYMBOLS[token.source];
  return symbol ? boxed(symbol) : <>{token.source}</>;
};
