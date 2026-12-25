import { readNumber } from "../../core/calc-input";
import { lineChart, svgOutput, type Series } from "../../core/chart-svg";
import { ToolError, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { compile } from "./expression";

const STEPS = 1200;

export const run: RunTool = (inputs, options) => {
  const lines = String(inputs.functions ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) throw new ToolError("invalid_input", "There is no function yet.", { fix: "Write one on each line, such as x^2 - 3." });
  if (lines.length > 6) throw new ToolError("too_large", "That is more than six functions.", { fix: "Plot up to six at a time." });
  const from = readNumber(options.from, "From x", { min: -1e9, max: 1e9 });
  const to = readNumber(options.to, "To x", { min: -1e9, max: 1e9 });
  if (to - from < 1e-6) throw new ToolError("invalid_input", "The x range is empty.", { fix: "Make “To x” larger than “From x”." });
  const scope = { x: 0, a: Number(options.a), b: Number(options.b), c: Number(options.c) };

  const series: Series[] = lines.map((line) => {
    const f = compile(line.replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=/i, ""));
    return {
      name: `y = ${line.replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=\s*/i, "")}`,
      points: Array.from({ length: STEPS + 1 }, (_, i) => {
        scope.x = from + ((to - from) * i) / STEPS;
        const y = f(scope);
        return Number.isFinite(y) ? [scope.x, y] : null;
      }),
    };
  });

  let low: number;
  let high: number;
  if (String(options.low).trim() || String(options.high).trim()) {
    low = readNumber(options.low, "Lowest y", { empty: -10 });
    high = readNumber(options.high, "Highest y", { empty: 10 });
  } else {
    // The middle 96% of values, so that one pole does not flatten everything else.
    const values = series.flatMap((s) => s.points.flatMap((p) => (p ? [p[1]] : []))).sort((p, q) => p - q);
    if (!values.length) throw new ToolError("invalid_input", "No function has a value in this range.", { fix: "Change the x range." });
    const [first, last] = [values[0], values[values.length - 1]];
    [low, high] = [values[Math.floor(values.length * 0.02)], values[Math.floor(values.length * 0.98)]];
    if (last - first <= (high - low) * 2) [low, high] = [first, last];
    const pad = (high - low) * 0.05 || Math.abs(high) * 0.1 || 1;
    [low, high] = [low - pad, high + pad];
  }
  if (!(high - low > 1e-9) || !Number.isFinite(high - low))
    throw new ToolError("invalid_input", "The y range cannot be drawn.", { fix: "Set the lowest and highest y yourself." });

  // Breaks the line where it jumps across the whole picture, as at the poles of tan(x).
  for (const s of series)
    for (let i = s.points.length - 1; i > 0; i--) {
      const [p, q] = [s.points[i - 1], s.points[i]];
      if (p && q && Math.abs(q[1] - p[1]) > high - low && p[1] * q[1] < 0) s.points.splice(i, 0, null);
    }
  return svgOutput(lineChart(series, [from, to], [low, high], "x"), "plot.svg", [count(series.length, "function")]);
};
