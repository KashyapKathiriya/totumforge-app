import { money, readNumber } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const cost = readNumber(options.cost, "Unit cost", { min: 0 });
  const tax = readNumber(options.tax, "Tax", { min: 0, max: 1000, empty: 0 }) / 100;
  let price: number;
  if (options.know === "margin") {
    const margin = readNumber(options.value, "Margin", { max: 99.999 }) / 100;
    price = cost / (1 - margin);
  } else if (options.know === "markup") price = cost * (1 + readNumber(options.value, "Markup", { min: -100 }) / 100);
  else {
    price = readNumber(options.value, "Price", { min: 0 });
    if (options.taxIn) price /= 1 + tax;
  }
  const profit = price - cost;
  const percent = (part: number, of: number) => (of ? `${((part / of) * 100).toFixed(2)}%` : "none");
  const rows: [string, string][] = [
    ["Price before tax", money(price)],
    ["Price with tax", money(price * (1 + tax))],
    ["Profit per unit", money(profit)],
    ["Margin (profit ÷ price)", percent(profit, price)],
    ["Markup (profit ÷ cost)", percent(profit, cost)],
  ];
  if (tax) rows.push(["Tax per unit", money(price * tax)]);
  const fixed = readNumber(options.fixed, "Fixed costs", { min: 0, empty: 0 });
  const target = readNumber(options.target, "Target profit", { min: 0, empty: 0 });
  if (fixed || target) {
    if (profit <= 0)
      throw new ToolError("invalid_input", "This price never breaks even.", { fix: "Set a price above the unit cost, or clear the fixed costs." });
    // The small allowance keeps an exact answer from rounding up to one unit more.
    const units = (needed: number) => Math.ceil(needed / profit - 1e-9);
    rows.push(["Units to break even", units(fixed).toLocaleString("en")]);
    rows.push(["Sales to break even", money(units(fixed) * price)]);
    if (target) rows.push(["Units for target profit", units(fixed + target).toLocaleString("en")]);
  }
  return recordOutput(rows, [`${percent(profit, price)} margin`]);
};
