import { readNumber, short } from "../../core/calc-input";
import type { RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const FORMULAS: Record<string, { times: number; less: number }> = {
  "9.5": { times: 9.5, less: 0 },
  "10": { times: 10, less: 0 },
  minus: { times: 10, less: 0.75 },
};

export const run: RunTool = (_, options) => {
  const { times, less } = FORMULAS[String(options.formula)];
  const toPercent = options.way === "percent";
  const value = readNumber(options.value, toPercent ? "CGPA" : "Percentage", { min: 0, max: toPercent ? 10 : 100 });
  const result = toPercent ? Math.min(100, Math.max(0, (value - less) * times)) : Math.min(10, value / times + less);
  const text = short(Math.round(result * 100) / 100);
  return recordOutput([toPercent ? ["Percentage", `${text}%`] : ["CGPA", text]], [`Out of ${toPercent ? "100" : "10"}`]);
};
