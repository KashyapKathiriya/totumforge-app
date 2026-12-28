import { money, readNumber } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const monthly = readNumber(options.monthly, "Monthly investment", { min: 1, max: 1e10 });
  const rate = readNumber(options.rate, "Return", { min: -50, max: 100 });
  const years = readNumber(options.years, "Years", { min: 1, max: 60 });
  const step = readNumber(options.step, "Yearly raise", { min: 0, max: 100, empty: 0 });
  if (!Number.isInteger(years)) throw new ToolError("invalid_input", "Years is not a whole number.", { fix: "Use whole years, such as 10." });
  let value = 0;
  let invested = 0;
  for (let month = 0; month < years * 12; month++) {
    const paid = monthly * (1 + step / 100) ** Math.floor(month / 12);
    invested += paid;
    // Paid at the start of the month, and grown at a twelfth of the yearly rate, as fund calculators do.
    value = (value + paid) * (1 + rate / 1200);
  }
  const rows: [string, string][] = [
    ["Value at the end", money(value)],
    ["You invest", money(invested)],
    [value < invested ? "Loss" : "Gain", money(Math.abs(value - invested))],
  ];
  return recordOutput(rows, [count(years, "year"), "An estimate. Returns are never certain."]);
};
