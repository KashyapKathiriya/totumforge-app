import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { svgOutput } from "../../core/svg-doc";
import { textOutput } from "../../core/text";

type Point = [number, number];
const SHAPES: Record<string, string> = {
  triangle: "50% 0, 100% 100%, 0 100%",
  trapezoid: "20% 0, 80% 0, 100% 100%, 0 100%",
  rhombus: "50% 0, 100% 50%, 50% 100%, 0 50%",
  pentagon: "50% 0, 100% 38%, 82% 100%, 18% 100%, 0 38%",
  hexagon: "25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%",
  octagon: "30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%",
  star: "50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%",
  arrow: "0 20%, 60% 20%, 60% 0, 100% 50%, 60% 100%, 60% 80%, 0 80%",
  chevron: "75% 0, 100% 50%, 75% 100%, 0 100%, 25% 50%, 0 0",
  bubble: "0 0, 100% 0, 100% 75%, 50% 75%, 25% 100%, 25% 75%, 0 75%",
  cross: "35% 0, 65% 0, 65% 35%, 100% 35%, 100% 65%, 65% 65%, 65% 100%, 35% 100%, 35% 65%, 0 65%, 0 35%, 35% 35%",
};
const invalid = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

/** The same seed always gives the same shape. */
function random(seed: number) {
  let state = (seed % 2147483646) + 1;
  for (let i = 0; i < 3; i++) state = (state * 48271) % 2147483647;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

/** Four numbers, repeated like the CSS shorthand when fewer are given. */
function four(text: string): number[] {
  const n = text
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (!n.length || n.length > 4 || n.some((v) => !Number.isFinite(v) || v < 0))
    throw invalid("The second radii are not numbers.", "Write up to four numbers, such as 10 40 10 40.");
  return [n[0], n[1] ?? n[0], n[2] ?? n[0], n[3] ?? n[1] ?? n[0]];
}

const short = (values: string[]) => {
  const [a, b, c, d] = values;
  if (b !== d) return values.join(" ");
  if (a !== c) return `${a} ${b} ${c}`;
  return a === b ? a : `${a} ${b}`;
};

/** A rectangle with elliptical corners, shrunk as CSS does when two corners overlap. */
function roundedPath(w: number, h: number, horizontal: number[], vertical: number[]) {
  const ratios = [
    w / (horizontal[0] + horizontal[1]),
    h / (vertical[1] + vertical[2]),
    w / (horizontal[2] + horizontal[3]),
    h / (vertical[3] + vertical[0]),
  ];
  const factor = Math.min(1, ...ratios.filter((r) => Number.isFinite(r)));
  const x = horizontal.map((n) => +(n * factor).toFixed(2));
  const y = vertical.map((n) => +(n * factor).toFixed(2));
  const arc = (i: number, tx: number, ty: number) => `A${x[i]} ${y[i]} 0 0 1 ${tx} ${ty}`;
  return `M${x[0]} 0H${w - x[1]}${arc(1, w, y[1])}V${h - y[2]}${arc(2, w - x[2], h)}H${x[3]}${arc(3, 0, h - y[3])}V${y[0]}${arc(0, x[0], 0)}Z`;
}

/** A smooth closed curve through points at uneven distances from the middle. */
function blobPath(size: number, points: number, wobble: number, seed: number) {
  const next = random(seed);
  const middle = size / 2;
  const at: Point[] = Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * 2 * Math.PI;
    const reach = middle * 0.82 * (1 - (wobble / 100) * 0.6 * next());
    return [middle + reach * Math.cos(angle), middle + reach * Math.sin(angle)];
  });
  const get = (i: number) => at[(i + points) % points];
  const f = ([x, y]: Point) => `${+x.toFixed(1)} ${+y.toFixed(1)}`;
  // Catmull-Rom control points.
  const curves = at.map((p, i) => {
    const [before, after, later] = [get(i - 1), get(i + 1), get(i + 2)];
    const one: Point = [p[0] + (after[0] - before[0]) / 6, p[1] + (after[1] - before[1]) / 6];
    const two: Point = [after[0] - (later[0] - p[0]) / 6, after[1] - (later[1] - p[1]) / 6];
    return `C${f(one)} ${f(two)} ${f(after)}`;
  });
  return `M${f(at[0])}${curves.join("")}Z`;
}

function polygonPoints(options: OptionValues): [string, string][] {
  const text = options.shape === "custom" ? String(options.points) : SHAPES[String(options.shape)];
  const points = text
    .split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair): [string, string] => {
      const found = /^(-?\d+(?:\.\d+)?)%?\s+(-?\d+(?:\.\d+)?)%?$/.exec(pair);
      if (!found) throw invalid(`“${pair.slice(0, 30)}” is not a point.`, "Write points in percent, such as 50% 0, 100% 100%, 0 100%.");
      return [found[1], found[2]];
    });
  if (points.length < 3 || points.length > 100) throw invalid("A shape needs 3 to 100 points.", "Add or remove points.");
  return points;
}

export const run: RunTool = (_, options) => {
  const svg = options.output === "svg";
  const [w, h] = [320, 240];
  const picture = (width: number, height: number, path: string, fact: string) =>
    svgOutput("shape.svg", width, height, `<path d="${path}" fill="#6b4eff"/>`, [fact]);

  if (options.mode === "clip") {
    const points = polygonPoints(options);
    if (svg) {
      const path = points.map(([x, y], i) => `${i ? "L" : "M"}${(Number(x) * w) / 100} ${(Number(y) * h) / 100}`).join("") + "Z";
      return picture(w, h, path, `${points.length} points`);
    }
    const value = points.map(([x, y]) => `${Number(x) ? `${x}%` : "0"} ${Number(y) ? `${y}%` : "0"}`).join(", ");
    return textOutput(`clip-path: polygon(${value});`, [`${points.length} points`]);
  }
  if (options.mode === "blob") {
    const size = Number(options.size);
    const path = blobPath(size, Number(options.count), Number(options.wobble), Number(options.seed));
    if (svg) return picture(size, size, path, `Seed ${options.seed}`);
    return textOutput(`width: ${size}px;\nheight: ${size}px;\nclip-path: path("${path}");`, [`Seed ${options.seed}`, "Fixed pixel size"]);
  }

  const unit = String(options.unit);
  let horizontal: number[];
  let vertical: number[];
  if (options.mode === "organic") {
    const next = random(Number(options.seed));
    const one = () => Math.round(30 + next() * 40);
    // Each pair on a side adds up to 100%, so no side is ever cut.
    const [top, right, bottom, left] = [one(), one(), one(), one()];
    horizontal = [top, 100 - top, bottom, 100 - bottom];
    vertical = [left, right, 100 - right, 100 - left];
  } else {
    horizontal = [options.topLeft, options.topRight, options.bottomRight, options.bottomLeft].map(Number);
    vertical = String(options.vertical).trim() ? four(String(options.vertical)) : horizontal;
  }
  const u = options.mode === "organic" ? "%" : unit;
  if (svg) {
    const pixels = (list: number[], whole: number) => (u === "%" ? list.map((n) => (n * whole) / 100) : list);
    return picture(w, h, roundedPath(w, h, pixels(horizontal, w), pixels(vertical, h)), `${w} × ${h} preview`);
  }
  const text = (list: number[]) => short(list.map((n) => (n ? `${n}${u}` : "0")));
  const same = vertical.every((n, i) => n === horizontal[i]);
  return textOutput(`border-radius: ${text(horizontal)}${same && options.mode !== "organic" ? "" : ` / ${text(vertical)}`};`, [
    options.mode === "organic" ? `Seed ${options.seed}` : "Four corners",
  ]);
};
