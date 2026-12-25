import { unzipSync } from "fflate";
import { ToolError } from "../../core/contract";
import { attribute, child, children, parseXml, textOf, type Node } from "./xml";

export type DateKind = "date" | "datetime" | "time";
/** A date is kept as ISO text, marked so that each output can write it its own way. */
export type Value = string | number | boolean | { kind: DateKind | "duration"; text: string; serial: number } | null;
export interface Sheet {
  name: string;
  rows: Value[][];
  /** Formulas that were saved without a result. */
  uncalculated: number;
}

const MOST_UNPACKED = 100 * 1024 * 1024;
const MOST_CELLS = 1_000_000;

const broken = (name: string, details?: string) =>
  new ToolError("invalid_input", `${name} is not a readable Excel workbook.`, {
    fix: "Open it in a spreadsheet and save it as .xlsx again.",
    details,
  });

/** "BC12" as zero-based column and row. */
export function cellAt(reference: string): { column: number; row: number } | null {
  const match = /^\$?([A-Za-z]{0,3})\$?(\d{0,7})$/.exec(reference.trim());
  if (!match || (!match[1] && !match[2])) return null;
  let column = 0;
  for (const letter of match[1].toUpperCase()) column = column * 26 + letter.charCodeAt(0) - 64;
  return { column: column - 1, row: Number(match[2] || 0) - 1 };
}

/** Which kind of date a number format shows, if any. */
export function dateKind(id: number, code: string | undefined): DateKind | "duration" | null {
  if (code === undefined) {
    if (id >= 14 && id <= 17) return "date";
    if (id === 22) return "datetime";
    if ((id >= 18 && id <= 21) || id === 45 || id === 47) return "time";
    if (id === 46) return "duration";
    if ((id >= 27 && id <= 36) || (id >= 50 && id <= 58)) return "date";
    return null;
  }
  // Only the first section counts, without quoted words, escapes, colors and locales.
  const clean = code
    .replace(/"[^"]*"/g, "")
    .replace(/[\\_*]./g, "")
    .split(";")[0]
    .toLowerCase();
  if (/\[(h+|m+|s+)\]/.test(clean)) return "duration";
  const bare = clean.replace(/\[[^\]]*\]/g, "");
  if (/general|[#0?]/.test(bare.replace(/s\.0+/g, "s"))) return null;
  const day = /[yd]/.test(bare);
  const time = /[hs]/.test(bare);
  if (day) return time ? "datetime" : "date";
  if (time) return "time";
  return /m/.test(bare) ? "date" : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Excel counts days, from 1900 or from 1904. */
export function serialToText(serial: number, kind: DateKind | "duration", from1904: boolean): string | null {
  if (serial < 0 || serial >= 2958466) return null;
  const total = Math.round(serial * 86400);
  const clock = (seconds: number) => `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  if (kind === "duration") return clock(total);
  const days = Math.floor(total / 86400);
  const time = clock(total - days * 86400);
  if (kind === "time" && days === 0) return time;
  // The 1900 system has a 29 February 1900 that never was.
  if (!from1904 && days === 60) return kind === "date" ? "1900-02-29" : `1900-02-29 ${time}`;
  const start = from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, days < 60 ? 31 : 30);
  const date = new Date(start + days * 86400000).toISOString().slice(0, 10);
  return kind === "date" && total % 86400 === 0 ? date : `${date} ${time}`;
}

/** Excel writes characters that XML cannot hold as _x000D_. */
const unescape = (text: string) => text.replace(/_x([\da-fA-F]{4})_/g, (_, code: string) => String.fromCharCode(parseInt(code, 16)));
/** Text in one piece or in styled runs. */
const richText = (node: Node | undefined) =>
  unescape([...children(node, "t"), ...children(node, "r").flatMap((run) => children(run, "t"))].map(textOf).join(""));

export interface Workbook {
  names: string[];
  from1904: boolean;
  sheet: (index: number) => Sheet;
}

export function openWorkbook(bytes: Uint8Array, file: string): Workbook {
  let unpacked = 0;
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, {
      filter: ({ name, originalSize }) => {
        if (!/\.(xml|rels)$/i.test(name)) return false;
        unpacked += originalSize;
        if (unpacked > MOST_UNPACKED)
          throw new ToolError("too_large", `${file} is too large to open here.`, { fix: "Copy the sheet you need into a smaller workbook." });
        return true;
      },
    });
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw broken(file, String(error));
  }
  const read = (path: string): Node | undefined => {
    const data = entries[path];
    if (!data) return undefined;
    try {
      return parseXml(new TextDecoder().decode(data));
    } catch (error) {
      throw broken(file, String(error));
    }
  };

  const workbook = child(read("xl/workbook.xml"), "workbook");
  if (!workbook) throw broken(file, "There is no xl/workbook.xml.");
  const targets = new Map(
    children(child(read("xl/_rels/workbook.xml.rels"), "Relationships"), "Relationship").map((rel) => {
      const target = attribute(rel, "Target") ?? "";
      return [attribute(rel, "Id"), target.startsWith("/") ? target.slice(1) : `xl/${target}`];
    }),
  );
  const listed = children(child(workbook, "sheets"), "sheet")
    .map((sheet) => ({ name: attribute(sheet, "name") ?? "Sheet", path: targets.get(attribute(sheet, "id")) }))
    // Chart sheets have no cells.
    .filter((sheet): sheet is { name: string; path: string } => Boolean(sheet.path?.includes("worksheets/")));
  if (!listed.length) throw broken(file, "It has no worksheets.");
  const from1904 = /^(1|true)$/.test(attribute(child(workbook, "workbookPr"), "date1904") ?? "");

  const shared = children(child(read("xl/sharedStrings.xml"), "sst"), "si").map(richText);
  const styles = child(read("xl/styles.xml"), "styleSheet");
  const codes = new Map(
    children(child(styles, "numFmts"), "numFmt").map((format) => [Number(attribute(format, "numFmtId")), attribute(format, "formatCode")]),
  );
  const kinds = children(child(styles, "cellXfs"), "xf").map((xf) => {
    const id = Number(attribute(xf, "numFmtId") ?? 0);
    return dateKind(id, codes.get(id));
  });

  let cells = 0;
  const sheet = (index: number): Sheet => {
    const { name, path } = listed[index];
    const root = child(read(path), "worksheet");
    if (!root) throw broken(file, `${path} is missing.`);
    const rows: Value[][] = [];
    let uncalculated = 0;
    let nextRow = 0;
    for (const row of children(child(root, "sheetData"), "row")) {
      const at = Number(attribute(row, "r") ?? nextRow + 1) - 1;
      if (!(at >= 0 && at < 1_048_576)) throw broken(file, "A row number is out of range.");
      nextRow = at + 1;
      let nextColumn = 0;
      for (const cell of children(row, "c")) {
        const column = cellAt(attribute(cell, "r") ?? "")?.column ?? nextColumn;
        if (!(column >= 0 && column < 16_384)) throw broken(file, "A column is out of range.");
        nextColumn = column + 1;
        const type = attribute(cell, "t") ?? "n";
        const raw = child(cell, "v") ? textOf(child(cell, "v")) : undefined;
        let value: Value = null;
        if (type === "inlineStr") value = richText(child(cell, "is"));
        else if (raw === undefined) {
          if (child(cell, "f")) uncalculated++;
        } else if (type === "s") value = shared[Number(raw)] ?? null;
        else if (type === "str" || type === "e") value = unescape(raw);
        else if (type === "b") value = raw === "1";
        else if (type === "d") value = raw;
        else if (raw !== "" && Number.isFinite(Number(raw))) {
          const serial = Number(raw);
          const kind = kinds[Number(attribute(cell, "s") ?? 0)];
          const text = kind ? serialToText(serial, kind, from1904) : null;
          value = text === null ? serial : { kind: kind!, text, serial };
        }
        if (value === null || value === "") continue;
        // Empty rows and cells before this one are filled in, so the limit counts them too.
        cells += Math.max(0, column + 1 - (rows[at]?.length ?? 0)) + Math.max(0, at - rows.length);
        if (cells > MOST_CELLS)
          throw new ToolError("too_large", `${file} has over a million cells.`, {
            fix: "Choose one sheet, or copy the part you need into a new workbook.",
          });
        while (rows.length <= at) rows.push([]);
        while (rows[at].length < column) rows[at].push(null);
        rows[at][column] = value;
      }
    }
    return { name, rows, uncalculated };
  };
  return { names: listed.map((one) => one.name), from1904, sheet };
}
