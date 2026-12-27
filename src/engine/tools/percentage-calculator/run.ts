import { ungroup } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

function read(value: unknown): number {
  const text = String(value ?? "").trim();
  const number = Number(ungroup(text.replace(/[\s%$€£₹]/g, "")));
  if (!/\d/.test(text) || !Number.isFinite(number))
    throw new ToolError("invalid_input", `“${text}” is not a number.`, { fix: "Type digits, such as 15 or 2,400." });
  return number;
}
// Below 1, digits are counted from the first that is not zero, so a tiny result does not read as 0.
const show = (n: number) =>
  Number(n.toPrecision(12)).toLocaleString("en", Math.abs(n) < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 4 });
const nonZero = (n: number) => {
  if (n === 0) throw new ToolError("invalid_input", "This cannot be worked out from zero.", { fix: "Use a number other than 0." });
  return n;
};

export const run: RunTool = (inputs, options) => {
  const a = read(inputs.a);
  const b = read(inputs.b);
  const rows: [string, string][] = [];
  switch (options.mode) {
    case "of":
      rows.push([`${show(a)}% of ${show(b)}`, show((a * b) / 100)]);
      break;
    case "share":
      rows.push([`${show(a)} of ${show(b)}`, `${show((a / nonZero(b)) * 100)}%`]);
      break;
    case "change": {
      const percent = ((b - a) / Math.abs(nonZero(a))) * 100;
      rows.push(["Change", `${percent > 0 ? "+" : ""}${show(percent)}%`], ["Difference", show(b - a)]);
      break;
    }
    case "off":
    case "on": {
      const part = (a * b) / 100;
      const total = options.mode === "off" ? b - part : b + part;
      rows.push(["Total", show(total)], [options.mode === "off" ? "You save" : "Added", show(part)]);
      if (Number(options.people) > 1) rows.push(["Each pays", show(total / Number(options.people))]);
      break;
    }
    case "before": {
      const before = b / nonZero(1 + a / 100);
      rows.push(["Before", show(before)], ["The percentage part", show(b - before)]);
    }
  }
  return recordOutput(rows, []);
};
