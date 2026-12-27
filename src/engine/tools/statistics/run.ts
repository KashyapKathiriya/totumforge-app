import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

// Below 1, digits are counted from the first that is not zero, so small measurements do not read as 0.
const show = (n: number) =>
  Number(n.toPrecision(12)).toLocaleString("en", Math.abs(n) < 1 ? { maximumSignificantDigits: 6 } : { maximumFractionDigits: 6 });

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.numbers ?? "").trim();
  // On its own, "100,200,300" is a list, because one number has no statistics. "1,000,000" can only be one number.
  const list = /^\d{1,3}(,[1-9]\d\d)+$/.test(text);
  const words = text.split(/[\s;]+|,(?=\s|$)|(?<=\s),/).flatMap((word) => {
    // "1,250" is one number, and "3,4,5" is three.
    if (!word) return [];
    return !list && /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(word) ? [word.replaceAll(",", "")] : word.split(",").filter(Boolean);
  });
  const numbers = words.map((word) => {
    const n = Number(word);
    if (!Number.isFinite(n))
      throw new ToolError("invalid_input", `“${word.slice(0, 30)}” is not a number.`, { fix: "Separate numbers with spaces, commas or lines." });
    return n;
  });
  if (!numbers.length) throw new ToolError("invalid_input", "There are no numbers.", { fix: "Type or paste some, such as 4, 8, 15." });
  const sorted = [...numbers].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = numbers.reduce((total, x) => total + x, 0);
  const mean = sum / n;
  const spread = numbers.reduce((total, x) => total + (x - mean) ** 2, 0);
  /** Between the two nearest values, as spreadsheets do it. */
  const at = (share: number) => {
    const place = (n - 1) * share;
    const low = Math.floor(place);
    return sorted[low] + (place - low) * ((sorted[low + 1] ?? sorted[low]) - sorted[low]);
  };
  const seen = new Map<number, number>();
  for (const x of sorted) seen.set(x, (seen.get(x) ?? 0) + 1);
  let most = 0;
  for (const times of seen.values()) most = Math.max(most, times);
  const modes = [...seen].filter(([, times]) => times === most).map(([x]) => x);
  const percentile = Number(options.percentile);
  const rows: [string, string][] = [
    ["Sum", show(sum)],
    ["Mean", show(mean)],
    ["Median", show(at(0.5))],
    ["Mode", most === 1 ? "No value repeats" : modes.slice(0, 10).map(show).join("; ")],
    ["Smallest", show(sorted[0])],
    ["Largest", show(sorted[n - 1])],
    ["Lower quartile", show(at(0.25))],
    ["Upper quartile", show(at(0.75))],
    [`Percentile ${percentile}`, show(at(percentile / 100))],
    ["Deviation, sample", n > 1 ? show(Math.sqrt(spread / (n - 1))) : "Needs two numbers"],
    ["Deviation, all", show(Math.sqrt(spread / n))],
  ];
  return recordOutput(rows, [count(n, "number")]);
};
