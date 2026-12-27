import { money, readNumber, short } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

export const run: RunTool = (inputs, options) => {
  const base = String(options.base).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(base)) throw new ToolError("invalid_input", "The base needs a three-letter code.", { fix: "Write a code such as EUR." });
  const rates = new Map([[base, 1]]);
  for (const [i, raw] of String(inputs.rates ?? "")
    .split("\n")
    .entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const found = /^([A-Za-z]{3})\s*[=:\t ]\s*([\d.,]+)$/.exec(line);
    // A comma is only a thousands separator. "1,09" is refused rather than read as 109.
    const rate = found && /^(\d{1,3}(,\d{3})+|\d*)(\.\d*)?$/.test(found[2]) ? Number(found[2].replace(/,/g, "")) : NaN;
    if (!found || !(rate > 0) || !Number.isFinite(rate))
      throw new ToolError("invalid_input", `Line ${i + 1} is not a rate.`, {
        fix: "Write a code and its rate with a decimal point, such as USD 1.09.",
        at: { line: i + 1, column: 1 },
      });
    rates.set(found[1].toUpperCase(), rate);
  }
  if (rates.size < 2) throw new ToolError("invalid_input", "There are no rates yet.", { fix: `Write what 1 ${base} buys, such as USD 1.09.` });

  const amount = readNumber(options.amount, "Amount", { min: 0 });
  const from = String(options.from).trim().toUpperCase() || base;
  const to = String(options.to).trim().toUpperCase();
  for (const code of [from, to])
    if (code && !rates.has(code))
      throw new ToolError("invalid_input", `There is no rate for ${code.slice(0, 10)}.`, { fix: `Add a line such as ${code.slice(0, 3)} 1.25.` });

  const value = (code: string) => (amount / rates.get(from)!) * rates.get(code)!;
  const codes = [...rates.keys()].filter((code) => code !== from);
  if (to && to !== from) codes.sort((a, b) => Number(b === to) - Number(a === to));
  const rows = codes.map((code): [string, string] => [code, value(code) && value(code) < 0.01 ? short(value(code)) : money(value(code))]);
  const first = codes[0];
  rows.push([`1 ${from} in ${first}`, short(rates.get(first)! / rates.get(from)!)]);
  return recordOutput(rows, [`${money(amount)} ${from}`, `${count(rates.size - 1, "rate")} you typed`]);
};
