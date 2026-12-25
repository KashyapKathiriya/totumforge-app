import { ToolError, type RunTool } from "../../core/contract";
import { columnIndex, columnType, isNumeric, naturalOrder, parseNumber, readTable, tidyNumber, writeTable } from "../../core/table";
import { count, textOutput } from "../../core/text";

/** What is collected for one cell of the result. */
interface Bucket {
  rows: number;
  numbers: number[];
  values: Set<string>;
}
const bucket = (): Bucket => ({ rows: 0, numbers: [], values: new Set() });

const NAMES: Record<string, string> = {
  sum: "Sum",
  average: "Average",
  count: "Count",
  unique: "Different",
  min: "Lowest",
  max: "Highest",
  median: "Middle",
};

function summarize({ rows, numbers, values }: Bucket, how: string): string {
  if (how === "count") return String(rows);
  if (how === "unique") return String(values.size);
  if (!numbers.length) return "";
  if (how === "min") return tidyNumber(numbers.reduce((a, b) => Math.min(a, b)));
  if (how === "max") return tidyNumber(numbers.reduce((a, b) => Math.max(a, b)));
  if (how === "median") {
    const sorted = [...numbers].sort((a, b) => a - b);
    const half = sorted.length >> 1;
    return tidyNumber(sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2);
  }
  const sum = numbers.reduce((a, b) => a + b, 0);
  return tidyNumber(how === "average" ? sum / numbers.length : sum);
}

export const run: RunTool = (inputs, options) => {
  const table = readTable(inputs.table);
  const { header, rows } = table;
  if (!rows.length) throw new ToolError("invalid_input", "The table has headings but no rows.", { fix: "Add rows under the headings." });
  const types = header.map((_, i) => columnType(rows.map((row) => row[i])));
  const how = String(options.how);
  const list = (given: string) =>
    given
      .split(",")
      .filter((part) => part.trim())
      .map((part) => columnIndex(header, part));

  let groups = list(String(options.rows));
  const across = String(options.across).trim() ? columnIndex(header, String(options.across)) : -1;
  if (!groups.length) {
    const first = types.findIndex((type, i) => !isNumeric(type) && i !== across);
    groups = [Math.max(0, first)];
  }
  let value = String(options.value).trim() ? columnIndex(header, String(options.value)) : -1;
  if (value < 0) value = types.findIndex((type, i) => isNumeric(type) && !groups.includes(i) && i !== across);
  const counting = how === "count" || how === "unique";
  if (value < 0 && how === "unique") value = header.findIndex((_, i) => !groups.includes(i) && i !== across);
  if (value < 0 && how !== "count")
    throw new ToolError("invalid_input", "There is no number column to work on.", { fix: "Name a column under Values, or choose Count." });

  const cells = new Map<string, Bucket>();
  const rowKeys = new Map<string, string[]>();
  const columns = new Set<string>();
  let skipped = 0;
  const add = (rowKey: string, column: string, cell: string) => {
    const key = `${rowKey}\u0000${column}`;
    let found = cells.get(key);
    if (!found) cells.set(key, (found = bucket()));
    found.rows++;
    if (cell) found.values.add(cell);
    if (!counting) {
      const number = parseNumber(cell);
      if (number !== null) found.numbers.push(number);
    }
  };
  // Totals are worked out from the rows themselves, so an average of a total is right.
  const ALL = "\u0001";
  for (const row of rows) {
    const names = groups.map((i) => row[i].trim());
    const rowKey = JSON.stringify(names);
    const column = across < 0 ? "" : row[across].trim();
    const cell = value < 0 ? "" : row[value].trim();
    if (!counting && cell && parseNumber(cell) === null) skipped++;
    rowKeys.set(rowKey, names);
    columns.add(column);
    if (columns.size > 500)
      throw new ToolError("too_large", "That column has over 500 different values, too many to spread across.", {
        fix: "Use it as a row group instead.",
      });
    add(rowKey, column, cell);
    add(rowKey, ALL, cell);
    add(ALL, column, cell);
    add(ALL, ALL, cell);
  }

  const sortedColumns = [...columns].sort(naturalOrder);
  const sortedRows = [...rowKeys].sort(([, a], [, b]) => {
    for (let i = 0; i < a.length; i++) {
      const order = naturalOrder(a[i], b[i]);
      if (order) return order;
    }
    return 0;
  });
  if (sortedRows.length * sortedColumns.length > 500_000)
    throw new ToolError("too_large", "The result would have over 500,000 cells.", { fix: "Group by columns with fewer different values." });

  const measure = how === "count" ? "Count" : `${NAMES[how]} of ${header[value]}`;
  const totals = Boolean(options.totals);
  const get = (rowKey: string, column: string) => summarize(cells.get(`${rowKey}\u0000${column}`) ?? bucket(), how);
  const empty = how === "count" || how === "sum" ? "0" : "";
  const at = (rowKey: string, column: string) => (cells.has(`${rowKey}\u0000${column}`) ? get(rowKey, column) : empty);
  const wide = across >= 0;
  const result: string[][] = [
    [
      ...groups.map((i) => header[i]),
      ...(wide ? sortedColumns.map((column) => column || "(blank)") : [measure]),
      ...(wide && totals ? ["Total"] : []),
    ],
    ...sortedRows.map(([key, names]) => [
      ...names.map((name) => name || "(blank)"),
      ...sortedColumns.map((column) => at(key, column)),
      ...(wide && totals ? [get(key, ALL)] : []),
    ]),
  ];
  if (totals)
    result.push(["Total", ...groups.slice(1).map(() => ""), ...sortedColumns.map((column) => get(ALL, column)), ...(wide ? [get(ALL, ALL)] : [])]);

  const facts = [measure, count(sortedRows.length, "group"), count(rows.length, "row read", "rows read")];
  if (skipped) facts.push(`${count(skipped, "value")} not a number, left out`);
  return textOutput(writeTable(result, table.delimiter), facts);
};
