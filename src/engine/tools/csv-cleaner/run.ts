import { ToolError, type RunTool } from "../../core/contract";
import { isBlankRow, padRows, parseRecords, uniqueNames, widthOf, writeTable, DELIMITER_NAMES } from "../../core/table";
import { count, textOutput } from "../../core/text";
import { findDate, type DateOrder } from "./dates";

const LISTED = 200;

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.table ?? "");
  const parsed = parseRecords(text);
  if (!parsed.records.length) throw new ToolError("invalid_input", "There is no table to clean.", { fix: "Paste CSV or cells from a spreadsheet." });
  const width = widthOf(parsed.records);
  if (width * parsed.records.length > 1_000_000)
    throw new ToolError("too_large", "This table has over 1 million cells.", { fix: "Clean it in smaller parts." });

  const changes: string[] = [];
  const totals = new Map<string, number>();
  const note = (kind: string, line?: string) => {
    totals.set(kind, (totals.get(kind) ?? 0) + 1);
    if (line && changes.length < LISTED) changes.push(line);
  };
  const place = (row: number, column: number) => `Row ${row}, ${names[column]}`;
  const show = (value: string) => JSON.stringify(value.length > 60 ? `${value.slice(0, 60)}…` : value);

  const tidy = (cell: string) => {
    let next = options.trim ? cell.trim() : cell;
    if (options.spaces) next = next.replace(/[^\S\n]+/g, " ");
    return next;
  };
  const header = Boolean(options.header);
  const full = padRows(parsed.records, width);
  const names = header ? uniqueNames(full[0].map((cell) => cell.trim())) : Array.from({ length: width }, (_, i) => `column ${i + 1}`);

  // Row numbers count lines of the table as given, so the heading is row 1.
  let rows = full.map((row, at) => ({
    number: at + 1,
    cells: row.map((cell, column) => {
      const next = tidy(cell);
      if (next !== cell) note("cells trimmed", `Row ${at + 1}, ${names[column]}: ${show(cell)} → ${show(next)}`);
      return next;
    }),
  }));
  const head = header ? rows.shift() : undefined;

  if (options.empty) {
    rows = rows.filter((row) => {
      if (!isBlankRow(row.cells)) return true;
      note("empty rows removed", `Row ${row.number}: removed, it was empty`);
      return false;
    });
  }
  let keep = names.map((_, i) => i);
  if (options.empty && rows.length) {
    keep = keep.filter((i) => {
      const used = rows.some((row) => row.cells[i].trim()) || Boolean(head?.cells[i].trim());
      if (!used) note("empty columns removed", `Column ${i + 1}: removed, it was empty`);
      return used;
    });
  }

  if (options.dates) {
    for (const i of keep) {
      const filled = rows.filter((row) => row.cells[i].trim());
      const found = filled.map((row) => findDate(row.cells[i]));
      // Only columns that are mostly dates, so that version numbers and the like stay as they are.
      if (!filled.length || found.filter(Boolean).length < filled.length * 0.8) continue;
      let order: DateOrder | undefined = options.order === "auto" ? undefined : (options.order as DateOrder);
      if (!order) {
        const proofs = new Set(found.map((date) => date?.proves).filter(Boolean));
        if (proofs.size === 1) order = [...proofs][0];
      }
      for (const row of filled) {
        const cell = row.cells[i];
        const date = findDate(cell, order);
        if (!date) note("values left in date columns that are not dates", `${place(row.number, i)}: ${show(cell)} is not a date, left as it is`);
        else if (!date.iso)
          note("unclear dates left as they are", `${place(row.number, i)}: ${show(cell)} could not be read for certain, left as it is`);
        else if (date.iso !== cell) {
          row.cells[i] = date.iso;
          note("dates rewritten", `${place(row.number, i)}: ${show(cell)} → ${date.iso}`);
        }
      }
    }
  }

  // Duplicates go before filling, so that a filled value never makes two rows look alike.
  if (options.dedupe) {
    const seen = new Map<string, number>();
    rows = rows.filter((row) => {
      const values = keep.map((i) => row.cells[i]);
      const key = JSON.stringify(options.anyCase ? values.map((value) => value.toLowerCase()) : values);
      const first = seen.get(key);
      if (first === undefined) seen.set(key, row.number);
      else note("duplicate rows removed", `Row ${row.number}: removed, same as row ${first}`);
      return first === undefined;
    });
  }

  if (options.fill !== "keep") {
    const above: string[] = [];
    for (const row of rows) {
      for (const i of keep) {
        if (row.cells[i].trim()) above[i] = row.cells[i];
        else {
          const value = options.fill === "above" ? above[i] : String(options.with);
          if (!value) continue;
          row.cells[i] = value;
          note("blanks filled", `${place(row.number, i)}: blank → ${show(value)}`);
        }
      }
    }
  }

  const facts = [count(rows.length, "row"), count(keep.length, "column")];
  const total = [...totals.values()].reduce((sum, n) => sum + n, 0);
  facts.push(total ? count(total, "change") : "Nothing to change");
  const unclear = totals.get("unclear dates left as they are");
  if (unclear) facts.push(`${count(unclear, "unclear date")} left`);

  if (options.show === "report") {
    const lines = [
      `Rows: ${parsed.records.length - (header ? 1 : 0)} in, ${rows.length} out`,
      `Columns: ${width} in, ${keep.length} out`,
      `Separator: ${DELIMITER_NAMES[parsed.delimiter]}`,
      "",
      ...(total ? [...totals].map(([kind, n]) => `${kind[0].toUpperCase()}${kind.slice(1)}: ${n}`) : ["Nothing needed changing."]),
    ];
    if (changes.length) lines.push("", ...changes);
    if (total > changes.length && changes.length === LISTED) lines.push(`… and ${total - LISTED} more`);
    return textOutput(lines.join("\n"), facts);
  }
  const out = [...(head ? [head] : []), ...rows].map((row) => keep.map((i) => row.cells[i]));
  return textOutput(out.length && keep.length ? writeTable(out, parsed.delimiter) : "", facts);
};
