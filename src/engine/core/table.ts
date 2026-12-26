import Papa from "papaparse";
import { ToolError, type InputValue } from "./contract";

/** Reading, writing and understanding delimited tables. */

export const MAX_TABLE_TEXT = 10 * 1024 * 1024;
const DELIMITERS = [",", "\t", ";", "|"];

export const DELIMITER_NAMES: Record<string, string> = { ",": "comma", "\t": "tab", ";": "semicolon", "|": "pipe" };

/** The separator that splits the first lines most evenly. Quoted text does not count. */
export function detectDelimiter(text: string): string {
  const counts = DELIMITERS.map(() => [0]);
  let quoted = false;
  let lines = 0;
  let empty = true;
  const end = Math.min(text.length, 100_000);
  for (let i = 0; i < end && lines < 30; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === "\n") {
      if (!empty) {
        lines++;
        counts.forEach((list) => list.push(0));
      }
      empty = true;
      continue;
    } else if (!quoted) {
      const at = DELIMITERS.indexOf(c);
      if (at >= 0) counts[at][counts[at].length - 1]++;
    }
    if (c !== "\r") empty = false;
  }
  let best = ",";
  let bestScore = 0;
  counts.forEach((list, i) => {
    if (empty && list.length > 1) list.pop();
    const first = list[0];
    if (!first) return;
    const same = list.filter((n) => n === first).length / list.length;
    const score = same * 1000 + Math.min(first, 999);
    if (score > bestScore) [best, bestScore] = [DELIMITERS[i], score];
  });
  return best;
}

export interface Table {
  header: string[];
  /** Every row has one cell for each heading. */
  rows: string[][];
  delimiter: string;
}

/** All records as written, including blank ones between others. */
export function parseRecords(text: string, delimiter?: string): { records: string[][]; delimiter: string } {
  if (text.length > MAX_TABLE_TEXT)
    throw new ToolError("too_large", "This table is over 10 million characters.", { fix: "Split it into smaller files first." });
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const mark = delimiter || detectDelimiter(clean);
  const result = Papa.parse<string[]>(clean, { delimiter: mark, newline: "\n", skipEmptyLines: false });
  const broken = result.errors.find((error) => error.type === "Quotes");
  if (broken)
    throw new ToolError("invalid_input", "A quoted value is not closed properly.", {
      fix: 'Close the quote, and write a quote inside a value as two ("").',
      details: `Row ${(broken.row ?? 0) + 1}: ${broken.message}`,
    });
  const records = result.data;
  const blank = (row: string[]) => row.length === 1 && row[0] === "";
  while (records.length && blank(records[records.length - 1])) records.pop();
  return { records, delimiter: mark };
}

export const isBlankRow = (row: string[]) => row.every((cell) => !cell.trim());

/** Headings that are all filled and all different. */
export function uniqueNames(names: string[], ignoreCase = false): string[] {
  const used = new Set<string>();
  const key = (name: string) => (ignoreCase ? name.toLowerCase() : name);
  return names.map((given, i) => {
    const name = given.trim() || `column ${i + 1}`;
    let next = name;
    for (let n = 2; used.has(key(next)); n++) next = `${name}_${n}`;
    used.add(key(next));
    return next;
  });
}

export function padRows(rows: string[][], width: number): string[][] {
  return rows.map((row) => (row.length === width ? row : Array.from({ length: width }, (_, i) => row[i] ?? "")));
}

export const widthOf = (rows: string[][]) => rows.reduce((width, row) => Math.max(width, row.length), 0);

/** A table with its first row as headings. Blank lines are left out. */
export function readTable(input: InputValue | undefined, label = "table", delimiter?: string): Table {
  const text = typeof input === "string" ? input : "";
  const parsed = parseRecords(text, delimiter);
  const records = parsed.records.filter((row) => !(row.length === 1 && !row[0].trim()));
  if (!records.length)
    throw new ToolError("invalid_input", `The ${label} is empty.`, { fix: "Paste CSV or cells from a spreadsheet, with headings in the first row." });
  const width = widthOf(records);
  if (width * records.length > 2_000_000)
    throw new ToolError("too_large", "This table has over 2 million cells.", { fix: "Keep fewer rows or columns." });
  const [header, ...rows] = padRows(records, width);
  return { header: uniqueNames(header), rows, delimiter: parsed.delimiter };
}

export function writeTable(rows: string[][], delimiter = ","): string {
  // A lone empty value needs quotes, or its line would read as blank.
  if (rows.length && widthOf(rows) === 1) return rows.map(([cell]) => (cell ? Papa.unparse([[cell]], { delimiter }) : '""')).join("\n");
  return Papa.unparse(rows, { delimiter, newline: "\n" });
}

/** Finds a column by its heading, or by its number from 1. */
export function columnIndex(header: string[], wanted: string, label = "table"): number {
  const name = wanted.trim();
  let at = header.indexOf(name);
  if (at < 0) at = header.findIndex((other) => other.toLowerCase() === name.toLowerCase());
  if (at < 0 && /^\d+$/.test(name) && Number(name) >= 1 && Number(name) <= header.length) at = Number(name) - 1;
  if (at < 0)
    throw new ToolError("invalid_input", `The ${label} has no column called “${name}”.`, {
      fix: `Use one of: ${header.slice(0, 20).join(", ")}${header.length > 20 ? ", …" : ""}.`,
    });
  return at;
}

const NUMBER = /^[+-]?(?:(?:0|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*)(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/** A plain or comma-grouped number. Codes with leading zeros, such as 007, are not numbers. */
export function parseNumber(cell: string): number | null {
  const text = cell.trim();
  if (!NUMBER.test(text)) return null;
  const value = Number(text.replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

export function validDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

const STAMP = /^(\d{4})-(\d\d)-(\d\d)(?:[T ]([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(\.\d+)?)?(Z|[+-](?:0\d|1[0-4]):?[0-5]\d)?)?$/;

/** An ISO date such as 2026-03-09, with or without a time. */
export function readStamp(cell: string): { time: boolean; zone: boolean; fraction: number } | null {
  const match = STAMP.exec(cell.trim());
  if (!match || !validDate(Number(match[1]), Number(match[2]), Number(match[3]))) return null;
  return { time: match[4] !== undefined, zone: match[6] !== undefined, fraction: match[5] ? match[5].length - 1 : 0 };
}

export type ColumnType = "integer" | "number" | "boolean" | "date" | "datetime" | "text" | "empty";

export function cellType(cell: string): ColumnType {
  const text = cell.trim();
  if (!text) return "empty";
  if (parseNumber(text) !== null) return /[.eE]/.test(text) ? "number" : "integer";
  if (/^(true|false|yes|no)$/i.test(text)) return "boolean";
  const stamp = readStamp(text);
  if (stamp) return stamp.time ? "datetime" : "date";
  return "text";
}

/** The one type that fits every filled cell. */
export function columnType(cells: Iterable<string>): ColumnType {
  let type: ColumnType = "empty";
  for (const cell of cells) {
    const next = cellType(cell);
    if (next === "empty" || next === type) continue;
    if (type === "empty") type = next;
    else if ((type === "integer" && next === "number") || (type === "number" && next === "integer")) type = "number";
    else if ((type === "date" && next === "datetime") || (type === "datetime" && next === "date")) type = "datetime";
    else return "text";
  }
  return type;
}

export const isNumeric = (type: ColumnType) => type === "integer" || type === "number";

/** Hides the tiny errors of binary fractions, such as 0.1 + 0.2. */
/** Hides the tail that binary arithmetic leaves (0.1 + 0.2), but keeps whole numbers and the cents of large amounts. */
export const tidyNumber = (value: number) => {
  if (Number.isSafeInteger(value)) return String(value);
  const digits = Math.min(15, Math.max(12, Math.trunc(Math.abs(value)).toString().length + 4));
  return String(Number(value.toPrecision(digits)));
};

export const naturalOrder = new Intl.Collator("en", { numeric: true, sensitivity: "variant" }).compare;

/** The text of a UTF-8 table file. */
export async function readTableFile({ name, blob }: { name: string; blob: Blob }): Promise<string> {
  if (blob.size > MAX_TABLE_TEXT)
    throw new ToolError("too_large", `${name} is over 10 MB.`, { fix: "Split it with a text tool first, or keep fewer rows." });
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await blob.arrayBuffer());
  } catch {
    text = "\0";
  }
  if (text.includes("\0"))
    throw new ToolError("unsupported_format", `${name} is not a UTF-8 text file.`, { fix: "In your spreadsheet, save it as CSV UTF-8." });
  return text;
}
