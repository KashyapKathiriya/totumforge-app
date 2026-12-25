import { ToolError, type RunTool } from "../../core/contract";
import { svgOutput } from "../../core/svg-doc";
import { count, textOutput } from "../../core/text";
import { bezierPoints, simplify, spring, type Point } from "./curve";

const PRESETS: Record<string, number[]> = {
  ease: [0.25, 0.1, 0.25, 1],
  in: [0.42, 0, 1, 1],
  out: [0, 0, 0.58, 1],
  "in-out": [0.42, 0, 0.58, 1],
  "out-quart": [0.25, 1, 0.5, 1],
  "out-back": [0.34, 1.56, 0.64, 1],
  "in-out-back": [0.68, -0.6, 0.32, 1.6],
};
const round = (n: number, digits = 3) => Number(n.toFixed(digits));

function numbers(text: string): number[] {
  const values = text
    .replace(/^\s*cubic-bezier\(|\)\s*;?\s*$/g, "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  if (
    values.length !== 4 ||
    values.some((n) => !Number.isFinite(n)) ||
    [values[0], values[2]].some((x) => x < 0 || x > 1) ||
    values.some((n) => Math.abs(n) > 10)
  )
    throw new ToolError("invalid_input", "These are not the four numbers of a curve.", {
      fix: "Write x1, y1, x2, y2, such as 0.25, 0.1, 0.25, 1. The two x values go from 0 to 1.",
    });
  return values;
}

function graph(points: Point[], handles?: number[]) {
  const ys = points.map((p) => p[1]);
  const [low, high] = [Math.min(0, ...ys, handles?.[1] ?? 0, handles?.[3] ?? 0), Math.max(1, ...ys, handles?.[1] ?? 1, handles?.[3] ?? 1)];
  const x = (n: number) => round(40 + n * 320, 1);
  const y = (n: number) => round(20 + ((high - n) / (high - low)) * 260, 1);
  const path = points.map(([a, b], i) => `${i ? "L" : "M"}${x(a)} ${y(b)}`).join("");
  const guide = handles
    ? `<path d="M${x(0)} ${y(0)}L${x(handles[0])} ${y(handles[1])}M${x(1)} ${y(1)}L${x(handles[2])} ${y(handles[3])}" stroke="#9aa0aa" fill="none"/><circle cx="${x(handles[0])}" cy="${y(handles[1])}" r="5" fill="#f2401f"/><circle cx="${x(handles[2])}" cy="${y(handles[3])}" r="5" fill="#04a47e"/>`
    : "";
  return `<rect width="400" height="300" fill="#fff"/><path d="M40 ${y(0)}H360M40 ${y(1)}H360" stroke="#d8dbe0" stroke-dasharray="4 4" fill="none"/>${guide}<path d="${path}" stroke="#1650ea" stroke-width="3" fill="none"/>`;
}

export const run: RunTool = (_, options) => {
  let points: Point[];
  let handles: number[] | undefined;
  let duration = Number(options.duration);
  const facts: string[] = [];
  if (options.mode === "spring") {
    const move = spring(Number(options.mass), Number(options.stiffness), Number(options.damping));
    // It has settled after the last moment when it is more than 0.1% away.
    let settle = 0;
    for (let ms = 1; ms <= 20_000; ms++) if (Math.abs(move(ms / 1000) - 1) > 0.001) settle = ms;
    if (settle >= 20_000)
      throw new ToolError("invalid_input", "This spring is still moving after 20 seconds.", { fix: "Raise the damping or the stiffness." });
    duration = settle + 1;
    points = Array.from({ length: 401 }, (_unused, i) => [i / 400, i === 400 ? 1 : move((i / 400) * (duration / 1000))]);
    facts.push(`${duration} ms`);
  } else {
    handles = options.preset === "custom" ? numbers(String(options.curve)) : PRESETS[String(options.preset)];
    points = bezierPoints(handles[0], handles[1], handles[2], handles[3]);
  }
  if (options.output === "svg") return svgOutput("easing.svg", 400, 300, graph(points, handles), facts.length ? facts : ["Easing curve"]);

  const kept = simplify(points, 0.004);
  // Places that are not evenly spaced need their percentage.
  const linear = `linear(${kept
    .map(([x, y], i) => (i === 0 || i === kept.length - 1 ? `${round(y)}` : `${round(y)} ${round(x * 100, 1)}%`))
    .join(", ")})`;
  const lines = handles
    ? [
        `transition-timing-function: cubic-bezier(${handles.join(", ")});`,
        "",
        "/* The same curve as linear() */",
        `transition-timing-function: ${linear};`,
      ]
    : [`transition-duration: ${duration}ms;`, `transition-timing-function: ${linear};`];
  return textOutput(lines.join("\n"), [...facts, count(kept.length, "point")]);
};
