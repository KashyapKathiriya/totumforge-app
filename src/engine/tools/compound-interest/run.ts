import { money, readNumber } from "../../core/calc-input";
import { lineChart, svgOutput, type Series } from "../../core/chart-svg";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput, textOutput } from "../../core/text";

export const run: RunTool = (_, options) => {
  const start = readNumber(options.start, "Starting amount", { min: 0, max: 1e12, empty: 0 });
  const deposit = readNumber(options.deposit, "Monthly deposit", { min: 0, max: 1e10, empty: 0 });
  const rate = readNumber(options.rate, "Rate", { min: -50, max: 100 });
  const years = readNumber(options.years, "Years", { min: 1, max: 100 });
  if (!Number.isInteger(years)) throw new ToolError("invalid_input", "Years is not a whole number.", { fix: "Use whole years, such as 5." });
  const inflation = readNumber(options.inflation, "Inflation", { min: -20, max: 100, empty: 0 });
  const often = Number(options.often);
  // The monthly growth that gives the same result as compounding `often` times a year.
  const monthly = often ? (1 + rate / 100 / often) ** (often / 12) - 1 : Math.exp(rate / 1200) - 1;
  const early = options.when === "start";

  let balance = start;
  const yearly = [{ year: 0, paid: start, balance: start, real: start }];
  for (let month = 1; month <= years * 12; month++) {
    if (early) balance += deposit;
    balance *= 1 + monthly;
    if (!early) balance += deposit;
    if (month % 12 === 0) {
      const year = month / 12;
      yearly.push({ year, paid: start + deposit * month, balance, real: balance / (1 + inflation / 100) ** year });
    }
  }
  const last = yearly[years];
  const facts = [`${money(last.balance)} after ${count(years, "year")}`];

  if (options.show === "table") {
    const lines = yearly.map((row) =>
      [row.year, row.paid, row.balance - row.paid, row.balance, ...(inflation ? [row.real] : [])]
        .map((v, i) => (i ? v.toFixed(2) : String(v)))
        .join(","),
    );
    const header = `Year,Paid in,Interest,Balance${inflation ? ",In today's money" : ""}`;
    return textOutput([header, ...lines].join("\n"), facts);
  }
  if (options.show === "summary") {
    const rows: [string, string][] = [
      ["Final balance", money(last.balance)],
      ["Paid in", money(last.paid)],
      ["Interest earned", money(last.balance - last.paid)],
      ["Effective yearly rate", `${(((1 + monthly) ** 12 - 1) * 100).toFixed(3)}%`],
    ];
    if (inflation) rows.push(["In today's money", money(last.real)]);
    return recordOutput(rows, facts);
  }
  const line = (name: string, pick: (row: typeof last) => number): Series => ({ name, points: yearly.map((row) => [row.year, pick(row)]) });
  const series = [line("Balance", (r) => r.balance), line("Paid in", (r) => r.paid)];
  if (inflation) series.push(line("Balance in today's money", (r) => r.real));
  const top = Math.max(1, ...yearly.flatMap((r) => [r.balance, r.paid, r.real]));
  return svgOutput(lineChart(series, [0, years], [0, top], "Years"), "compound-interest.svg", facts);
};
