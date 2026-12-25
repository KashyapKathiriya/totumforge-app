import Papa from "papaparse";
import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const MOST_ROWS = 100_000;
const MOST_COLUMNS = 500;

const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });
const huge = () =>
  new ToolError("too_large", "This is too much to lay out in columns.", { fix: `Use up to ${MOST_COLUMNS} columns and 100,000 lines.` });
/** Characters as read, so that an emoji counts once. */
const length = (text: string) => [...text].length;
const MARKS: Record<string, string> = { comma: ",", tab: "\t", semicolon: ";", pipe: "|" };

function detect(text: string): string {
  const first = text.split("\n", 1)[0].replace(/"[^"]*"/g, "");
  const found = ["tab", "pipe", "semicolon", "comma"].find((name) => first.includes(MARKS[name]));
  return found ?? "space";
}

/** "3,1,5-7" as positions from 0. "4-" runs to the last column. */
function pick(list: string, total: number): number[] {
  const chosen: number[] = [];
  for (const part of list
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)) {
    const [, from, dash, to] = /^(\d+)(?:\s*(-)\s*(\d*))?$/.exec(part) ?? [];
    if (!from) throw bad(`“${part.slice(0, 30)}” is not a column number.`, "Write numbers and ranges, such as 3,1 or 2-4.");
    const start = Number(from);
    const end = dash ? Number(to || total) : start;
    if (start < 1 || start > total || end < 1 || end > total)
      throw bad(`There is no column ${start > total || start < 1 ? start : end}.`, `The text has ${count(total, "column")}.`);
    for (let i = start; ; i += start <= end ? 1 : -1) {
      chosen.push(i - 1);
      if (chosen.length > MOST_COLUMNS) throw huge();
      if (i === end) break;
    }
  }
  return chosen;
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n+$/, "");
  if (!text.trim()) throw bad("There is no text to work on.", "Paste some lines with columns.");
  if (text.length > 5_000_000) throw huge();
  const split = options.split === "auto" ? detect(text) : String(options.split);

  let rows: string[][];
  if (split === "fixed") {
    const widths = String(options.widths)
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (!widths.length || widths.some((w) => !Number.isInteger(w) || w < 1 || w > 10_000))
      throw bad("The column widths are not numbers.", "Write how many characters each column has, such as 8,12,6.");
    if (widths.length > MOST_COLUMNS) throw huge();
    rows = text.split("\n").map((line) => {
      const chars = [...line];
      let at = 0;
      const cells = widths.map((width) =>
        chars
          .slice(at, (at += width))
          .join("")
          .trim(),
      );
      // Whatever is left over becomes one more column, so nothing is lost.
      if (chars.length > at) cells.push(chars.slice(at).join("").trim());
      return cells;
    });
  } else if (split === "space") {
    rows = text.split("\n").map((line) => line.trim().split(/\s+/));
  } else {
    const parsed = Papa.parse<string[]>(text, { delimiter: MARKS[split] });
    if (parsed.errors.some((error) => error.type === "Quotes")) throw bad("A quote is never closed.", "Add the missing double quote.");
    rows = parsed.data.map((row) => row.map((cell) => cell.trim()));
  }
  if (rows.length > MOST_ROWS) throw huge();
  const total = rows.reduce((most, row) => Math.max(most, row.length), 0);
  if (total > MOST_COLUMNS) throw huge();

  const listed = pick(String(options.columns), total);
  const all = Array.from({ length: total }, (_, i) => i);
  const order = !listed.length ? all : options.keep === "cut" ? all.filter((i) => !listed.includes(i)) : listed;
  if (!order.length) throw bad("Every column would be removed.", "List fewer columns, or keep them instead.");
  if (order.length * rows.length > 2_000_000) throw huge();
  const picked = rows.map((row) => order.map((i) => row[i] ?? ""));
  const facts = [count(picked.length, "line"), count(order.length, "column")];

  const output = String(options.output === "same" ? (split === "fixed" || split === "space" ? "aligned" : split) : options.output);
  if (output !== "aligned") {
    const mark = output === "space" ? " " : MARKS[output];
    const quote = (cell: string) => (cell.includes(mark) || /["\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
    // A space is not quoted, because text split on spaces has no quoting.
    return textOutput(picked.map((row) => row.map(output === "space" ? (c) => c : quote).join(mark)).join("\n"), facts);
  }

  const flat = picked.map((row) => row.map((cell) => cell.replace(/\n/g, " ")));
  const widths = order.map((_, i) => flat.reduce((most, row) => Math.max(most, length(row[i])), 0));
  if (widths.reduce((sum, w) => sum + w, 0) * flat.length > 10_000_000) throw huge();
  const rightward = order.map((_, i) => {
    if (options.align !== "auto") return options.align === "right";
    // Numbers line up on the right. The first line may be a heading.
    const cells = flat
      .slice(flat.length > 1 ? 1 : 0)
      .map((row) => row[i])
      .filter(Boolean);
    return cells.length > 0 && cells.every((cell) => /^[-+]?[$€£₹]?\d[\d,]*(\.\d+)?%?$/.test(cell));
  });
  const lines = flat.map((row) =>
    row
      .map((cell, i) => {
        const gap = widths[i] - length(cell);
        const left = options.align === "center" ? Math.floor(gap / 2) : rightward[i] ? gap : 0;
        return " ".repeat(left) + cell + " ".repeat(gap - left);
      })
      .join("  ")
      .trimEnd(),
  );
  return textOutput(lines.join("\n"), facts);
};
