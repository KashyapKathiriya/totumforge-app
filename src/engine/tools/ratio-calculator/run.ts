import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const show = (n: number) => Number(n.toFixed(4)).toLocaleString("en", { maximumFractionDigits: 4, useGrouping: false });
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const KNOWN: [number, string][] = [
  [1, "1:1, square"],
  [5 / 4, "5:4"],
  [4 / 3, "4:3"],
  [3 / 2, "3:2"],
  [16 / 10, "16:10"],
  [16 / 9, "16:9"],
  [1.85, "1.85:1, cinema"],
  [21 / 9, "21:9"],
  [2.39, "2.39:1, widescreen cinema"],
];

export const run: RunTool = (inputs) => {
  const typed = String(inputs.ratio ?? "").trim();
  const [, a, b] = /^(\d+(?:\.\d+)?)\s*(?:x|×|:|\/|by)\s*(\d+(?:\.\d+)?)$/i.exec(typed) ?? [];
  const width = Number(a);
  const height = Number(b);
  if (!(width > 0 && height > 0))
    throw new ToolError("invalid_input", `“${typed.slice(0, 30)}” is not a ratio.`, { fix: "Write it like 1920 x 1080 or 16:9." });
  // Decimals become whole numbers first.
  const scale = 10 ** Math.max(a.split(".")[1]?.length ?? 0, b.split(".")[1]?.length ?? 0);
  const by = gcd(Math.round(width * scale), Math.round(height * scale));
  const value = width / height;
  const near = KNOWN.find(([known]) => Math.abs(known - Math.max(value, 1 / value)) / known < 0.01);
  const rows: [string, string][] = [
    ["Simplest ratio", `${Math.round(width * scale) / by}:${Math.round(height * scale) / by}`],
    ["As one number", `${show(value)}:1`],
    ["Orientation", value > 1 ? "Landscape" : value < 1 ? "Portrait" : "Square"],
  ];
  if (near) rows.push(["Close to", value < 1 ? `${near[1]}, turned upright` : near[1]]);
  const target = String(inputs.target ?? "").trim();
  if (target) {
    const [, size, side] = /^(\d+(?:\.\d+)?)\s*(w|wide|width|h|high|height)?$/i.exec(target) ?? [];
    if (!size)
      throw new ToolError("invalid_input", `“${target.slice(0, 30)}” is not a new size.`, { fix: "Write 1280w for a width, or 720h for a height." });
    const tall = side?.toLowerCase().startsWith("h");
    const next = tall ? [Number(size) * value, Number(size)] : [Number(size), Number(size) / value];
    rows.push(["New size", `${show(next[0])} × ${show(next[1])}`], ["Rounded", `${Math.round(next[0])} × ${Math.round(next[1])}`]);
  }
  return recordOutput(rows, []);
};
