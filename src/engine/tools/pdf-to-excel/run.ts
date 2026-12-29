import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { plainText } from "../../core/html-blocks";
import { readContent } from "../../core/pdf-content";
import { cellsOf, columnsOf, rowsOf, tablesOf, type Row } from "../../core/pdf-structure";
import { parseNumber, writeTable } from "../../core/table";
import { count } from "../../core/text";
import { writeWorkbook } from "../../core/xlsx-write";
import type { Value } from "../../core/xlsx-value";
import { packFiles } from "../../core/zip";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Numbers become numbers, so that they can be added up. Codes with leading zeros and very long ones stay text. */
function value(text: string): Value {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const number = /^-?0\d/.test(trimmed) || trimmed.replace(/\D/g, "").length > 15 ? null : parseNumber(trimmed);
  return number ?? trimmed;
}

const grid = (rows: Row[], columns: [number, number][]) => rows.map((row) => cellsOf(row, columns).map((cell) => plainText(cell).trim()));

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const { pages } = await readContent(file, {
    password: String(options.password),
    fix: "Type its password under More options.",
    pictures: false,
    signal,
    progress,
  });
  const sheets: { name: string; rows: string[][] }[] = [];
  pages.forEach((page, p) => {
    const rows = rowsOf(page.runs);
    if (!rows.length) return;
    if (options.take === "all") {
      // Columns come from the lines that have several parts, so that a title does not widen the first one.
      const wide = rows.filter((row) => row.pieces.length > 1);
      const columns = columnsOf(wide.length ? wide : rows);
      sheets.push({
        name: `Page ${p + 1}`,
        rows: rows.map((row) => (wide.length && row.pieces.length === 1 ? [row.pieces[0].text] : grid([row], columns)[0])),
      });
    } else
      tablesOf(rows).forEach((table, i) =>
        sheets.push({ name: `Page ${p + 1} table ${i + 1}`, rows: grid(rows.slice(table.from, table.to), table.columns) }),
      );
  });
  if (!sheets.length)
    throw new ToolError("invalid_input", options.take === "all" ? `${file.name} has no text.` : `No tables were found in ${file.name}.`, {
      fix: options.take === "all" ? "Run OCR to searchable PDF on it first." : "Set Take to Every line. A scan needs OCR first.",
    });
  const base = safeName(baseName(file.name));
  const facts = [count(sheets.length, options.take === "all" ? "sheet" : "table"), count(sheets.reduce((sum, s) => sum + s.rows.length, 0), "row")];
  if (options.to === "csv") {
    const parts = sheets.map((sheet) => ({
      name: sheets.length === 1 ? `${base}.csv` : `${base} ${sheet.name.toLowerCase()}.csv`,
      blob: new Blob([writeTable(sheet.rows)], { type: "text/csv" }),
      type: "text/csv",
    }));
    return packFiles(parts, `${base} tables`, facts);
  }
  const blob = new Blob([writeWorkbook(sheets.map((sheet) => ({ name: sheet.name, rows: sheet.rows.map((row) => row.map(value)) })))], { type: XLSX });
  return { kind: "file", file: { name: `${base}.xlsx`, blob, type: XLSX }, facts: [...facts, formatBytes(blob.size)] };
};
