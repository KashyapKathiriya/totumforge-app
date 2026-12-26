import { ungroup } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const SECONDS: Record<string, number> = { d: 86400, h: 3600, m: 60, s: 1 };

/** Reads "1:45", "1:45:30", "2h 30m" or "90 min", with a minus to take it away. */
function read(line: string): number {
  const text = line.trim().toLowerCase();
  const sign = text.startsWith("-") ? -1 : 1;
  const rest = text.replace(/^[+-]\s*/, "");
  const clock = /^(\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(rest);
  if (clock) return sign * (Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3] ?? 0));
  const unit = /(\d+(?:[.,]\d+)*)\s*(d(?:ays?)?|h(?:(?:ou)?rs?)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)(?![a-z])/g;
  const parts = [...rest.matchAll(unit)];
  if (!parts.length || rest.replace(unit, "").replace(/\band\b|[,\s]/g, ""))
    throw new ToolError("invalid_input", `“${line.trim().slice(0, 30)}” is not a length of time.`, {
      fix: "Write 1:45, 2h 30m or -15m, one on each line.",
    });
  return sign * parts.reduce((total, [, n, u]) => total + Number(ungroup(n)) * SECONDS[u[0]], 0);
}
const two = (n: number) => String(n).padStart(2, "0");
const number = (n: number) => n.toLocaleString("en", { maximumFractionDigits: 2 });

export const run: RunTool = (inputs, options) => {
  const lines = String(inputs.times ?? "")
    .split("\n")
    .filter((line) => line.trim());
  if (!lines.length) throw new ToolError("invalid_input", "There are no times to add.", { fix: "Write one on each line, such as 1:45." });
  const total = Math.round(lines.reduce((sum, line) => sum + read(line), 0));
  const size = Math.abs(total);
  const sign = total < 0 ? "-" : "";
  const [h, m, s] = [Math.floor(size / 3600), Math.floor(size / 60) % 60, size % 60];
  const rows: [string, string][] = [
    ["Total", `${sign}${h}:${two(m)}${s ? `:${two(s)}` : ""}`],
    ["Decimal hours", number(total / 3600)],
    ["Minutes", number(total / 60)],
    ["Days of 24 hours", number(total / 86400)],
  ];
  const rate = String(options.rate).trim();
  if (rate) {
    const amount = Number(ungroup(rate.replace(/[\s$€£₹]/g, "")));
    if (!Number.isFinite(amount)) throw new ToolError("invalid_input", "The hourly rate is not a number.", { fix: "Type digits, such as 450." });
    rows.push(["Pay", ((total / 3600) * amount).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })]);
  }
  return recordOutput(rows, [count(lines.length, "time") + " added"]);
};
