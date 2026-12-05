export const congruent = (
  <span className="text-xl leading-4 font-extralight">{`\u2245`}</span>
);

export const parallel = (
  <span className="text-xl leading-4 font-normal">{" \u2225 "}</span>
);

export const comma = <span>{",\t"}</span>;

export const perpendicular = (
  <span className="text-xl leading-4 font-normal">{" \u22A5 "}</span>
);

// for static text; `borderClass` colours the overline instead of `active`
export const segmentStr = (
  s: string,
  active: boolean,
  borderClass?: string,
) => (
  <span
    className={`font-notoSerif border-t-2 ${
      borderClass ?? (active ? "border-black" : "border-slate-400")
    }`}
  >
    {s}
  </span>
);
// for static text — curved overline matches the arc notation students write above endpoint labels
export const arcStr = (a: string, active: boolean, borderClass?: string) => (
  <span
    className={`font-notoSerif border-t-2 ${
      borderClass ?? (active ? "border-black" : "border-slate-400")
    }`}
    style={{
      display: "inline-block",
      borderRadius: "50% 50% 0 0 / 6px 6px 0 0",
    }}
  >
    {a}
  </span>
);
// for static text
export const circleStr = (c: string) => (
  <span className="font-notoSerif">
    <span className="text-l leading-4 font-semibold">{`⊙`}</span>
    {c}
  </span>
);
// for static text
export const triangleStr = (t: string) => (
  <span className="font-notoSerif">
    <span className="text-l leading-4 font-semibold">{`\u25B3`}</span>
    {t}
  </span>
);
// for static text
export const angleStr = (a: string) => (
  <span className="font-notoSerif">
    <span className="text-2xl leading-4">{`\u2220`}</span>
    {a}
  </span>
);

export const strs = {
  angle: "\u2220",
  congruent: "\u2245",
  similar: "\u223c",
  parallel: "\u2225",
  comma: ",\t",
  triangle: "\u25B3",
  right: " = 90°",
  perpendicular: "\u22A5",
};

export const resizedStrs = {
  congruent: (
    <span
      style={
        navigator.userAgent.includes("Mac")
          ? {
              fontSize: "2rem",
              verticalAlign: "baseline",
              lineHeight: "24px",
              flex: "inline",
            }
          : {}
      }
    >
      {"\u2245"}
    </span>
  ),
  parallel: (
    <span
      style={
        navigator.userAgent.includes("Mac")
          ? {
              fontSize: "2rem",
              verticalAlign: "baseline",
              lineHeight: "24px",
            }
          : {}
      }
    >
      {" \u2225 "}
    </span>
  ),
  perpendicular: (
    <span
      style={
        navigator.userAgent.includes("Mac")
          ? {
              fontSize: "2rem",
              verticalAlign: "baseline",
              lineHeight: "24px",
            }
          : {}
      }
    >
      {"\u22A5"}
    </span>
  ),
  similar: (
    <span
      style={
        navigator.userAgent.includes("Mac")
          ? {
              fontSize: "2rem",
              verticalAlign: "baseline",
              lineHeight: "24px",
              flex: "inline",
            }
          : {}
      }
    >
      {strs.similar}
    </span>
  ),
};

// for segments in questions
export const segmentQuestion = (s: string, clr?: string) => (
  <span style={{ borderTop: `2px solid ${clr || "black"}` }}>{s}</span>
);
