import { ToolError, type RunTool } from "../../core/contract";
import { cellType, naturalOrder, parseNumber, readStamp, readTable, tidyNumber, writeTable, type ColumnType } from "../../core/table";
import { count, textOutput } from "../../core/text";

/** Between the two nearest values, as spreadsheets work out QUARTILE. */
const quantile = (sorted: number[], q: number) => {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + (at - low) * ((sorted[low + 1] ?? sorted[low]) - sorted[low]);
};
const short = (value: string) => (value.length > 40 ? `${value.slice(0, 40)}…` : value).replace(/\n/g, " ");
const TYPE_NAMES: Record<ColumnType, string> = {
  integer: "whole number",
  number: "number",
  boolean: "yes or no",
  date: "date",
  datetime: "date and time",
  text: "text",
  empty: "empty",
};

function profile(name: string, cells: string[]) {
  const filled = cells.map((cell) => cell.trim()).filter(Boolean);
  const counts = new Map<string, number>();
  for (const value of filled) counts.set(value, (counts.get(value) ?? 0) + 1);

  const kinds = filled.map(cellType);
  const tally = new Map<ColumnType, number>();
  for (const kind of kinds) {
    // Whole numbers and fractions are one family, and so are dates with and without a time.
    const family = kind === "integer" ? "number" : kind === "datetime" ? "date" : kind;
    tally.set(family, (tally.get(family) ?? 0) + 1);
  }
  const [family, fit] = [...tally].sort((a, b) => b[1] - a[1])[0] ?? ["empty", 0];
  // A column counts as a type when nearly all of it fits. The rest is listed.
  const main: ColumnType = fit >= filled.length * 0.9 ? family : "text";
  let type = main;
  if (main === "number" && !kinds.includes("number")) type = "integer";
  if (main === "date" && kinds.includes("datetime")) type = "datetime";

  const info: [string, string][] = [
    ["Type", TYPE_NAMES[type]],
    [
      "Blank",
      `${cells.length - filled.length}${cells.length ? ` (${tidyNumber(Math.round(((cells.length - filled.length) / cells.length) * 1000) / 10)}%)` : ""}`,
    ],
    ["Different values", String(counts.size)],
  ];
  const strays =
    main === "text" ? [] : filled.filter((value, i) => !(main === "number" ? /integer|number/ : main === "date" ? /date/ : /boolean/).test(kinds[i]));
  if (strays.length) info.push(["Do not fit the type", `${strays.length}, such as ${[...new Set(strays)].slice(0, 3).map(short).join(", ")}`]);

  if (main === "number") {
    const numbers = filled.map(parseNumber).filter((n): n is number => n !== null);
    const sorted = [...numbers].sort((a, b) => a - b);
    const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    info.push(["Lowest", tidyNumber(sorted[0])], ["Highest", tidyNumber(sorted[sorted.length - 1])]);
    info.push(["Average", tidyNumber(mean)], ["Median", tidyNumber(quantile(sorted, 0.5))]);
    if (numbers.length > 1)
      info.push(["Standard deviation", tidyNumber(Math.sqrt(numbers.reduce((a, b) => a + (b - mean) ** 2, 0) / (numbers.length - 1)))]);
    // Tukey's fences. With very few values they say nothing useful.
    if (numbers.length >= 4) {
      const [q1, q3] = [quantile(sorted, 0.25), quantile(sorted, 0.75)];
      const out = numbers.filter((n) => n < q1 - 1.5 * (q3 - q1) || n > q3 + 1.5 * (q3 - q1));
      info.push(["Outliers", out.length ? `${out.length}: ${[...new Set(out)].slice(0, 5).map(tidyNumber).join(", ")}` : "none"]);
    }
  } else if (main === "date") {
    const dates = filled.filter((_, i) => /date/.test(kinds[i])).sort();
    // With a zone on every value, the moment counts and not the clock.
    if (dates.every((date) => readStamp(date)?.zone)) dates.sort((a, b) => Date.parse(a) - Date.parse(b));
    info.push(["Earliest", dates[0]], ["Latest", dates[dates.length - 1]]);
  } else if (filled.length) {
    let [low, high] = [Infinity, 0];
    for (const value of filled) {
      const length = [...value].length;
      low = Math.min(low, length);
      high = Math.max(high, length);
    }
    info.push(["Length", low === high ? String(low) : `${low} to ${high}`]);
  }
  const top = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || naturalOrder(a[0], b[0]));
  if (top.length)
    info.push([
      "Most common",
      top
        .slice(0, 3)
        .map(([value, n]) => `${short(value)} (${n})`)
        .join(", "),
    ]);
  else if (filled.length > 1) info.push(["Most common", "none, every value is different"]);
  return { name, info };
}

export const run: RunTool = (inputs, options) => {
  const { header, rows, delimiter } = readTable(inputs.table);
  if (header.length > 500) throw new ToolError("too_large", "Profiles cover up to 500 columns.", { fix: "Keep fewer columns." });
  const columns = header.map((name, i) =>
    profile(
      name,
      rows.map((row) => row[i]),
    ),
  );
  const seen = new Set(rows.map((row) => JSON.stringify(row)));
  const repeated = rows.length - seen.size;
  const facts = [count(rows.length, "row"), count(header.length, "column"), count(repeated, "repeated row")];

  if (options.to === "csv") {
    const labels = [...new Set(columns.flatMap((column) => column.info.map(([label]) => label)))];
    const table = [["Column", ...labels], ...columns.map(({ name, info }) => [name, ...labels.map((label) => new Map(info).get(label) ?? "")])];
    return textOutput(writeTable(table, delimiter), facts);
  }
  const report = columns.map(({ name, info }) => [name, ...info.map(([label, value]) => `  ${label}: ${value}`)].join("\n"));
  return textOutput(report.join("\n\n"), facts);
};
