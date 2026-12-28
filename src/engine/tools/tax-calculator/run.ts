import { money, readNumber } from "../../core/calc-input";
import type { RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const run: RunTool = (_, options) => {
  const amount = cents(readNumber(options.amount, "Amount", { min: 0, max: 1e12 }));
  const rate = readNumber(options.rate, "Tax rate", { min: 0, max: 1000 });
  const inside = options.mode === "remove";
  const net = inside ? cents(amount / (1 + rate / 100)) : amount;
  const tax = inside ? cents(amount - net) : cents((amount * rate) / 100);
  const rows: [string, string][] = [
    inside ? ["Before tax", money(net)] : ["Total with tax", money(net + tax)],
    inside ? ["Total with tax", money(amount)] : ["Before tax", money(net)],
    ["Tax", money(tax)],
  ];
  if (options.split === "halves") {
    // An odd paisa goes to one half, so that the two still add up to the tax.
    const half = cents(tax / 2);
    rows.push([`CGST ${rate / 2}%`, money(half)], [`SGST ${rate / 2}%`, money(cents(tax - half))]);
  }
  return recordOutput(rows, [`${rate}% tax`]);
};
