import { money, readNumber } from "../../core/calc-input";
import { lineChart, svgOutput } from "../../core/chart-svg";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput, textOutput } from "../../core/text";

interface Month {
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/** A fixed-rate loan paid monthly. Each month's interest is rounded to the cent. */
function schedule(amount: number, rate: number, months: number, extra: number) {
  const r = rate / 1200;
  const payment = cents(r ? (amount * r) / (1 - (1 + r) ** -months) : amount / months);
  const rows: Month[] = [];
  let balance = amount;
  let paid = 0;
  let interestTotal = 0;
  while (balance > 0 && rows.length < months) {
    const interest = cents(balance * r);
    let principal = cents(Math.min(balance, payment - interest + extra));
    if (rows.length === months - 1) principal = balance;
    if (principal <= 0)
      throw new ToolError("invalid_input", "The payment does not cover the interest.", { fix: "Use a shorter term or a lower rate." });
    balance = cents(balance - principal);
    rows.push({ payment: cents(principal + interest), interest, principal, balance });
    paid = cents(paid + principal + interest);
    interestTotal = cents(interestTotal + interest);
  }
  return { payment, rows, paid, interest: interestTotal };
}

const lasts = (months: number) =>
  [Math.floor(months / 12) && count(Math.floor(months / 12), "year"), months % 12 && count(months % 12, "month")].filter(Boolean).join(" ");

export const run: RunTool = (_, options) => {
  const amount = cents(readNumber(options.amount, "Amount", { min: 1, max: 1e12 }));
  const rate = readNumber(options.rate, "Rate", { min: 0, max: 100 });
  const months = Math.round(readNumber(options.years, "Years", { min: 0.08, max: 60 }) * 12);
  const extra = readNumber(options.extra, "Extra each month", { min: 0, max: 1e12, empty: 0 });
  const loan = schedule(amount, rate, months, extra);

  if (options.show === "schedule") {
    const header = ["Month", "Payment", "Interest", "Principal", "Balance"];
    const lines = loan.rows.map((row, i) => [String(i + 1), money(row.payment), money(row.interest), money(row.principal), money(row.balance)]);
    const widths = header.map((title, at) => Math.max(title.length, ...lines.map((line) => line[at].length)));
    const written = [header, ...lines].map((line) => line.map((cell, at) => cell.padStart(widths[at])).join("  "));
    return textOutput(written.join("\n"), [count(loan.rows.length, "payment"), `${money(loan.interest)} interest`]);
  }
  if (options.show === "chart") {
    const point = (values: number[]): [number, number][] => values.map((value, i) => [i / 12, value]);
    let total = 0;
    const interest = [0, ...loan.rows.map((row) => (total += row.interest))];
    const svg = lineChart(
      [
        { name: "Balance left", points: point([amount, ...loan.rows.map((row) => row.balance)]) },
        { name: "Interest paid so far", points: point(interest) },
      ],
      [0, loan.rows.length / 12],
      [0, Math.max(amount, total)],
      "Years",
    );
    return svgOutput(svg, "loan.svg", [`${money(loan.payment + extra)} a month`, lasts(loan.rows.length)]);
  }

  const rows: [string, string][] = [
    ["Monthly payment", money(loan.payment)],
    ["Total paid", money(loan.paid)],
    ["Total interest", money(loan.interest)],
    ["Paid off after", lasts(loan.rows.length)],
  ];
  if (extra) {
    const plain = schedule(amount, rate, months, 0);
    rows.push(["Interest saved by paying extra", money(plain.interest - loan.interest)]);
    rows.push(["Time saved", lasts(plain.rows.length - loan.rows.length) || "none"]);
  }
  if (String(options.otherRate).trim() || String(options.otherYears).trim()) {
    const otherRate = readNumber(options.otherRate, "Other rate", { min: 0, max: 100, empty: rate });
    const otherMonths = Math.round(readNumber(options.otherYears, "Other years", { min: 0.08, max: 60, empty: months / 12 }) * 12);
    const other = schedule(amount, otherRate, otherMonths, extra);
    rows.push(["Other loan: monthly payment", money(other.payment)]);
    rows.push(["Other loan: total interest", money(other.interest)]);
    const difference = other.interest - loan.interest;
    rows.push(["Other loan: interest difference", `${money(Math.abs(difference))} ${difference < 0 ? "less" : "more"}`]);
  }
  return recordOutput(rows, [count(loan.rows.length, "payment")]);
};
