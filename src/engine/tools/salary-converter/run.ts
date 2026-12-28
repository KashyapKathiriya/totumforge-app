import { money, readNumber } from "../../core/calc-input";
import type { RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const pay = readNumber(options.pay, "Pay", { min: 0, max: 1e12 });
  const hours = readNumber(options.hours, "Hours a week", { min: 1, max: 168 });
  const days = readNumber(options.days, "Days a week", { min: 1, max: 7 });
  const weeks = readNumber(options.weeks, "Paid weeks a year", { min: 1, max: 53 });
  const perYear: Record<string, number> = { hour: hours * weeks, day: days * weeks, week: weeks, month: 12, year: 1 };
  const year = pay * perYear[String(options.per)];
  const rows = (
    [
      ["year", "A year"],
      ["month", "A month"],
      ["week", "A week"],
      ["day", "A day"],
      ["hour", "An hour"],
    ] as const
  ).map(([per, label]): [string, string] => [label, money(year / perYear[per])]);
  return recordOutput(rows, ["Before tax and deductions"]);
};
