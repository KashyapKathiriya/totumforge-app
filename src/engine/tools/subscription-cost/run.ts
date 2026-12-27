import Papa from "papaparse";
import { money } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

/** Times a year. */
function frequency(text: string): number | null {
  const word = text.trim().toLowerCase();
  if (!word) return 12;
  const every = /^(?:every )?(\d+)? ?(day|week|month|year)s?$/.exec(word);
  if (every) {
    const n = Number(every[1] ?? 1);
    return n ? { day: 365.25, week: 365.25 / 7, month: 12, year: 1 }[every[2] as "day"] / n : null;
  }
  const found: [RegExp, number][] = [
    [/^(daily|day)$/, 365.25],
    [/^(weekly|week|wk)$/, 365.25 / 7],
    [/^(fortnightly|biweekly)$/, 365.25 / 14],
    [/^(monthly|month|mo|m)$/, 12],
    [/^(quarterly|quarter)$/, 4],
    [/^(half-yearly|semiannual(ly)?|6mo)$/, 2],
    [/^(yearly|year|annual(ly)?|yr|y)$/, 1],
  ];
  return found.find(([pattern]) => pattern.test(word))?.[1] ?? null;
}

export const run: RunTool = (inputs) => {
  const text = String(inputs.list ?? "");
  if (text.length > 500_000) throw new ToolError("too_large", "This list is too long.", { fix: "Paste up to a few thousand lines." });
  const delimiter = text.includes("\t") ? "\t" : text.includes(";") ? ";" : ",";
  const { data } = Papa.parse<string[]>(text.trim(), { delimiter, skipEmptyLines: true });
  const items: { name: string; year: number; category: string }[] = [];
  for (const [i, cells] of data.entries()) {
    const [name = "", price = "", period = "", category = ""] = cells.map((cell) => cell.trim());
    const digits = price.replace(/[\s$€£¥]|,(?=\d{3}(\D|$))/g, "");
    const amount = digits ? Number(digits) : NaN;
    // A header row has words where the price would be.
    if (i === 0 && !Number.isFinite(amount) && /price|cost|amount/i.test(price)) continue;
    const times = frequency(period);
    if (!name || !Number.isFinite(amount) || amount < 0 || times === null)
      throw new ToolError("invalid_input", `Line ${i + 1} cannot be read.`, {
        fix: "Write name, price, period and category, such as Music, 9.99, monthly, Fun. Put prices with a decimal comma in another form.",
        at: { line: i + 1, column: 1 },
      });
    items.push({ name, year: amount * times, category: category || "Other" });
  }
  if (!items.length)
    throw new ToolError("invalid_input", "There are no subscriptions yet.", { fix: "Write one on each line: Music, 9.99, monthly." });

  const total = items.reduce((sum, item) => sum + item.year, 0);
  const both = (year: number) => `${money(year / 12)} a month, ${money(year)} a year`;
  const groups = new Map<string, number>();
  for (const item of items) groups.set(item.category, (groups.get(item.category) ?? 0) + item.year);
  const share = (year: number) => (total ? `${Math.round((year / total) * 100)}%` : "0%");
  const output = recordOutput(
    [
      ["Total", both(total)],
      ["Per day", money(total / 365.25)],
    ],
    [count(items.length, "subscription"), `${money(total / 12)} a month`],
  );
  for (const [category, year] of [...groups].sort((a, b) => b[1] - a[1])) output.rows.push({ label: category, note: share(year), value: both(year) });
  const biggest = [...items].sort((a, b) => b.year - a.year)[0];
  if (items.length > 1) output.rows.push({ label: "Costs most", note: biggest.name, value: both(biggest.year) });
  return output;
};
