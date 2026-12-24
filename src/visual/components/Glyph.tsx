import type { CSSProperties } from "react";
import { getTool, type CategoryId } from "@/bridge";
import { HUES, layersFor } from "@/visual/lib/shapes";

/** The gradients that every icon on the page shares. The shell draws them once. */
export const GlyphColors = () => (
  <svg className="glyph-colors" aria-hidden>
    <defs>
      {Object.entries(HUES).map(([name, [from, to]]) => (
        <linearGradient key={name} id={`hue-${name}`} gradientUnits="userSpaceOnUse" x1="10" y1="2" x2="38" y2="46">
          <stop stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      ))}
    </defs>
  </svg>
);

/** The icon of a tool, or of a category. Its layers drift apart when the control around it is pointed at. */
export function Glyph(props: { tool: string } | { category: CategoryId }) {
  const layers = "tool" in props ? layersFor(getTool(props.tool)!.category, props.tool) : layersFor(props.category);
  return (
    <svg className="glyph" viewBox="0 0 48 48" aria-hidden>
      {layers.map(({ d, c, s }, i) => {
        const paint = c === "#fff" ? c : `url(#hue-${c})`;
        const line = { fill: "none", stroke: paint, strokeWidth: s, strokeLinecap: "round", strokeLinejoin: "round" } as const;
        return <path key={d} d={d} style={{ "--n": i - (layers.length - 1) / 2 } as CSSProperties} {...(s ? line : { fill: paint })} />;
      })}
    </svg>
  );
}
