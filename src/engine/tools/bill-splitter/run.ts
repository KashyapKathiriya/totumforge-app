import { money, readNumber } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const bill = Math.round(readNumber(options.bill, "Bill", { min: 0, max: 1e12 }) * 100);
  const tip = readNumber(options.tip, "Tip", { min: 0, max: 1000, empty: 0 });
  const people = readNumber(options.people, "People", { min: 1, max: 1000 });
  if (!Number.isInteger(people)) throw new ToolError("invalid_input", "People is not a whole number.", { fix: "Use a number such as 4." });
  // Worked in hundredths, so that no share loses one.
  const added = Math.round((bill * tip) / 100);
  const total = bill + added;
  const rounded = options.round === true;
  const share = rounded ? Math.ceil(total / people / 100) * 100 : Math.floor(total / people);
  const over = share * people - total;
  const rows: [string, string][] = [
    ["Each pays", money(share / 100)],
    ["Tip", money(added / 100)],
    ["Total", money(total / 100)],
  ];
  if (over > 0) rows.push(["Extra from rounding", money(over / 100)]);
  if (over < 0) rows.push([-over === 1 ? "One person pays" : `${-over} people pay`, money((share + 1) / 100)]);
  return recordOutput(rows, [people === 1 ? "1 person" : `${people} people`]);
};
