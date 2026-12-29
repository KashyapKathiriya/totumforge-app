import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { parseNumber, parseRecords, readStamp, readTableFile, uniqueNames, widthOf, writeTable } from "../../core/table";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { cellAt, openWorkbook, type Value } from "../../core/xlsx-read";
import { MOST_TEXT, writeWorkbook } from "../../core/xlsx-write";

interface Loaded {
  name: string;
  rows: Value[][];
  uncalculated: number;
}
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Text from a CSV file as the values a spreadsheet would hold. */
function typed(cell: string): Value {
  if (!cell) return null;
  const number = parseNumber(cell);
  // Long digit strings are codes. A number would lose their last digits.
  if (number !== null && cell.replace(/\D/g, "").length <= 15) return number;
  if (/^(true|false)$/i.test(cell)) return cell.toLowerCase() === "true";
  const stamp = readStamp(cell);
  if (stamp && !stamp.zone && !stamp.fraction && cell >= "1900-03-01") {
    const serial = (Date.parse(`${cell.trim().replace(" ", "T")}${stamp.time ? "Z" : ""}`) - Date.UTC(1899, 11, 30)) / 86400000;
    return { kind: stamp.time ? "datetime" : "date", text: cell.trim(), serial };
  }
  return cell;
}

/** A cell range such as A1:D20, B:D or 2:10. */
export function crop(rows: Value[][], range: string): Value[][] {
  if (!range.trim()) return rows;
  const [from, to, more] = range.split(":").map(cellAt);
  if (!from || !to || more !== undefined)
    throw new ToolError("invalid_input", `“${range}” is not a cell range.`, { fix: "Write it like A1:D20, B:D or 2:10." });
  const width = widthOf(rows as string[][]);
  const span = (a: number, b: number, size: number) =>
    a < 0 && b < 0 ? [0, size - 1] : [Math.max(0, Math.min(a, b)), Math.max(a, b) < 0 ? size - 1 : Math.max(a, b)];
  const [top, bottom] = span(from.row, to.row, rows.length);
  const [left, right] = span(from.column, to.column, width);
  // A range past the data adds nothing but blank cells.
  return rows
    .slice(top, bottom + 1)
    .map((row) => Array.from({ length: Math.max(0, Math.min(right + 1, width) - left) }, (_, i) => row[left + i] ?? null));
}

const asText = (value: Value) =>
  value === null ? "" : typeof value === "object" ? value.text : typeof value === "boolean" ? (value ? "TRUE" : "FALSE") : String(value);
const asJson = (value: Value) => (value !== null && typeof value === "object" ? value.text : value);

function pick(names: string[], wanted: string): number[] {
  const given = wanted.trim();
  if (!given) return names.map((_, i) => i);
  let at = names.findIndex((name) => name.toLowerCase() === given.toLowerCase());
  if (at < 0 && /^\d+$/.test(given) && Number(given) >= 1 && Number(given) <= names.length) at = Number(given) - 1;
  if (at < 0) throw new ToolError("invalid_input", `There is no sheet called “${given}”.`, { fix: `Use one of: ${names.slice(0, 20).join(", ")}.` });
  return [at];
}

async function load(file: FileItem, sheet: string): Promise<{ sheets: Loaded[]; from1904: boolean; workbook: boolean; total: number }> {
  const start = new Uint8Array(await file.blob.slice(0, 8).arrayBuffer());
  if (start[0] === 0x50 && start[1] === 0x4b) {
    if (file.blob.size > 30 * 1024 * 1024)
      throw new ToolError("too_large", `${file.name} is over 30 MB.`, { fix: "Copy the sheet you need into a smaller workbook." });
    const book = openWorkbook(new Uint8Array(await file.blob.arrayBuffer()), file.name);
    return { sheets: pick(book.names, sheet).map(book.sheet), from1904: book.from1904, workbook: true, total: book.names.length };
  }
  if (start[0] === 0xd0 && start[1] === 0xcf)
    throw new ToolError("unsupported_format", `${file.name} is an old .xls file or a locked workbook.`, {
      fix: "Open it in a spreadsheet and save it as .xlsx without a password.",
    });
  // Reading it as text would turn a damaged workbook into rows of nonsense.
  if (/\.xlsx$/i.test(file.name))
    throw new ToolError("unsupported_format", `${file.name} is not a readable .xlsx workbook.`, {
      fix: "Download or export it again, or rename it if it is a CSV file.",
    });
  const { records } = parseRecords(await readTableFile(file));
  if (records.length * widthOf(records) > 1_000_000)
    throw new ToolError("too_large", `${file.name} has over a million cells.`, { fix: "Convert it in smaller parts." });
  const rows = records.map((row) => row.map((cell) => typed(cell)));
  return { sheets: [{ name: baseName(file.name), rows, uncalculated: 0 }], from1904: false, workbook: false, total: 1 };
}

function toJson(rows: Value[][], header: boolean): unknown[] {
  const width = widthOf(rows as string[][]);
  const full = rows.map((row) => Array.from({ length: width }, (_, i) => asJson(row[i] ?? null)));
  if (!header) return full;
  const names = uniqueNames((full[0] ?? []).map((value) => String(value ?? "")));
  return full
    .slice(1)
    .filter((row) => row.some((value) => value !== null))
    .map((row) => Object.fromEntries(names.map((name, i) => [name, row[i]])));
}

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const { sheets, from1904, workbook, total } = await load(file, String(options.sheet));
  signal.throwIfAborted();
  const range = String(options.range);
  const cut = sheets.map((sheet) => ({ ...sheet, rows: crop(sheet.rows, range) }));
  if (cut.every((sheet) => !sheet.rows.some((row) => row.some((value) => value !== null))))
    throw new ToolError("invalid_input", "There is nothing in those cells.", { fix: "Check the sheet and the range." });

  const base = safeName(baseName(file.name));
  const rowCount = cut.reduce((sum, sheet) => sum + sheet.rows.length, 0);
  const facts = [workbook ? `${cut.length} of ${count(total, "sheet")}` : "CSV file", count(rowCount, "row")];
  const uncalculated = cut.reduce((sum, sheet) => sum + sheet.uncalculated, 0);
  if (uncalculated) facts.push(`${count(uncalculated, "formula")} had no saved result`);
  const make = (name: string, data: BlobPart, type: string): EngineFile => ({ name, blob: new Blob([data], { type }), type });

  // "auto" turns a workbook into CSV and a CSV file into a workbook.
  const to = options.to === "auto" ? (workbook ? "csv" : "xlsx") : String(options.to);
  if (to === "xlsx") {
    facts.push("Values only, without formulas or styling");
    const long = cut.reduce((sum, sheet) => sum + sheet.rows.flat().filter((v) => typeof v === "string" && v.length > MOST_TEXT).length, 0);
    if (long) facts.push(`${count(long, "cell")} cut to ${MOST_TEXT.toLocaleString("en")} characters, the most Excel holds`);
    return { kind: "file", file: make(`${base}.xlsx`, writeWorkbook(cut, from1904), XLSX), facts };
  }
  if (to === "json") {
    const header = Boolean(options.header);
    const value = cut.length === 1 ? toJson(cut[0].rows, header) : Object.fromEntries(cut.map((sheet) => [sheet.name, toJson(sheet.rows, header)]));
    return { kind: "file", file: make(`${base}.json`, `${JSON.stringify(value, null, 2)}\n`, "text/plain"), facts };
  }
  const taken = new Set<string>();
  const parts = cut.map((sheet) => {
    const stem = cut.length === 1 ? base : `${base} ${safeName(sheet.name)}`;
    let name = stem;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${stem} (${n})`;
    taken.add(name.toLowerCase());
    const width = widthOf(sheet.rows as string[][]);
    const rows = sheet.rows.map((row) => Array.from({ length: width }, (_, i) => asText(row[i] ?? null)));
    const text = width ? `${writeTable(rows, to === "tsv" ? "\t" : ",")}\n` : "";
    // Excel needs the byte order mark to read accented letters in a CSV file.
    return make(`${name}.${to}`, options.bom ? `\uFEFF${text}` : text, "text/plain");
  });
  return packFiles(parts, `${base} sheets`, facts);
};
