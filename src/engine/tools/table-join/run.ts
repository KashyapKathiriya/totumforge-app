import { ToolError, type RunTool } from "../../core/contract";
import { columnIndex, readTable, uniqueNames, writeTable, type Table } from "../../core/table";
import { count, textOutput } from "../../core/text";

const MOST_ROWS = 200_000;

/** Pairs of columns that must match: "id=customer_id, region". */
function keyColumns(given: string, left: Table, right: Table): [number, number][] {
  const parts = given.split(",").filter((part) => part.trim());
  if (parts.length)
    return parts.map((part) => {
      const [a, b = a] = part.split("=");
      return [columnIndex(left.header, a, "first table"), columnIndex(right.header, b, "second table")];
    });
  const lower = right.header.map((name) => name.toLowerCase());
  const at = left.header.findIndex((name) => lower.includes(name.toLowerCase()));
  if (at < 0)
    throw new ToolError("invalid_input", "The two tables share no column heading.", {
      fix: "Say which columns to match, such as id=customer_id.",
    });
  return [[at, lower.indexOf(left.header[at].toLowerCase())]];
}

export const run: RunTool = (inputs, options) => {
  const left = readTable(inputs.left, "first table");
  const right = readTable(inputs.right, "second table");
  const keys = keyColumns(String(options.keys), left, right);
  const type = String(options.type);

  const keyOf = (row: string[], side: 0 | 1) => {
    const values = keys.map((pair) => {
      const value = row[pair[side]].trim();
      return options.anyCase ? value.toLowerCase() : value;
    });
    // As in a database, a blank key matches nothing.
    return values.some((value) => !value) ? null : JSON.stringify(values);
  };
  const index = new Map<string, number[]>();
  right.rows.forEach((row, at) => {
    const key = keyOf(row, 1);
    if (key === null) return;
    const list = index.get(key);
    if (list) list.push(at);
    else index.set(key, [at]);
  });

  const rightKeys = keys.map((pair) => pair[1]);
  const extra = right.header.map((_, i) => i).filter((i) => !rightKeys.includes(i));
  const blankLeft = left.header.map(() => "");
  const blankRight = extra.map(() => "");
  const used = new Array<boolean>(right.rows.length).fill(false);
  const pairs: string[][] = [];
  const onlyLeft: string[][] = [];
  let matched = 0;

  for (const row of left.rows) {
    const key = keyOf(row, 0);
    const found = key === null ? undefined : index.get(key);
    if (!found) {
      onlyLeft.push(row);
      if (type === "left" || type === "full") pairs.push([...row, ...blankRight]);
      continue;
    }
    matched++;
    for (const at of found) {
      used[at] = true;
      if (type !== "unmatched") pairs.push([...row, ...extra.map((i) => right.rows[at][i])]);
    }
    if (pairs.length > MOST_ROWS)
      throw new ToolError("too_large", "The join makes over 200,000 rows, because keys repeat in both tables.", {
        fix: "Match on more columns, or remove repeated keys first.",
      });
  }
  const onlyRight = right.rows.filter((_, at) => !used[at]);
  /** A row that only the second table has, with its keys under the first table's key columns. */
  const fromRight = (row: string[]) => {
    const start = [...blankLeft];
    for (const [a, b] of keys) start[a] = row[b];
    return [...start, ...extra.map((i) => row[i])];
  };
  if (type === "right" || type === "full") for (const row of onlyRight) pairs.push(fromRight(row));

  const taken = new Set(left.header.map((name) => name.toLowerCase()));
  const header = uniqueNames([
    ...left.header,
    ...extra.map((i) => (taken.has(right.header[i].toLowerCase()) ? `${right.header[i]} (2)` : right.header[i])),
  ]);
  const rows =
    type === "unmatched"
      ? [["only in", ...header], ...onlyLeft.map((row) => ["first", ...row, ...blankRight]), ...onlyRight.map((row) => ["second", ...fromRight(row)])]
      : [header, ...pairs];
  const facts = [
    count(rows.length - 1, "row"),
    `${matched.toLocaleString("en")} of ${count(left.rows.length, "first-table row")} matched`,
    `${count(onlyRight.length, "second-table row")} unmatched`,
    `Matched on ${keys.map(([a, b]) => (left.header[a] === right.header[b] ? left.header[a] : `${left.header[a]} = ${right.header[b]}`)).join(", ")}`,
  ];
  return textOutput(writeTable(rows, left.delimiter), facts);
};
