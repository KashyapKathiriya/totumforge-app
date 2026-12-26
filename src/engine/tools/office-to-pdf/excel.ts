import { ToolError } from "../../core/contract";
import type { Block, Span } from "../../core/html-blocks";
import { child, children, descendants, textOf, type Package, type XmlNode } from "../../core/ooxml";

const MOST_CELLS = 60_000;

/** Column letters of a cell name such as "AB12", counted from 0. */
export const columnOf = (ref: string) => [...ref.replace(/\d+$/, "")].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** Whether a number format shows a date or a time. */
export function isDateFormat(id: number, code = "") {
  if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47)) return true;
  // Quoted words and bracketed colors are not date letters.
  return id >= 164 && /[ymdhs]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""));
}

/** Excel counts days from 1899-12-30, or from 1904-01-01 in workbooks made on old Macs. */
export function serialDate(serial: number, from1904: boolean) {
  const day = 86_400_000;
  // The 1900 system counts a 29 February 1900 that never happened.
  const days = from1904 ? serial + 1462 : serial < 60 ? serial + 1 : serial;
  const iso = new Date(Date.UTC(1899, 11, 30) + Math.round((days * day) / 1000) * 1000).toISOString();
  if (serial < 1) return iso.slice(11, 19);
  return Number.isInteger(serial) ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

export function showNumber(raw: string, formatId: number, code: string, from1904: boolean) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  if (isDateFormat(formatId, code) && value >= 0 && value < 2_958_466) return serialDate(value, from1904);
  const decimals = /\.(0+)/.exec(code)?.[1].length ?? (formatId === 2 || formatId === 4 || formatId === 10 ? 2 : 0);
  if (formatId === 9 || formatId === 10 || code.includes("%")) return `${(value * 100).toFixed(decimals)}%`;
  if ([2, 4].includes(formatId) || (formatId >= 164 && /0\.0|#,##/.test(code)))
    return value.toLocaleString("en", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: formatId === 4 || code.includes(","),
    });
  // Fifteen digits is all Excel keeps, and fewer would change long order or account numbers.
  return String(Number(value.toPrecision(15)));
}

export async function readWorkbook(pack: Package, name: string): Promise<{ blocks: Block[]; columns: number; lost: string[] }> {
  const main = "xl/workbook.xml";
  const workbook = child(await pack.xml(main), "workbook");
  const rels = await pack.rels(main);
  const shared = children(child(await pack.xml("xl/sharedStrings.xml"), "sst"), "si").map((si) =>
    // Phonetic guides are stored beside the text and are not part of it.
    descendants({ ...si, children: si.children.filter((c) => c.name !== "rPh") }, "t")
      .map(textOf)
      .join(""),
  );
  const styles = child(await pack.xml("xl/styles.xml"), "styleSheet");
  const codes = new Map(children(child(styles, "numFmts"), "numFmt").map((f) => [Number(f.attrs.numFmtId), f.attrs.formatCode]));
  const formats = children(child(styles, "cellXfs"), "xf").map((xf) => Number(xf.attrs.numFmtId ?? 0));
  const from1904 = ["1", "true"].includes(child(workbook, "workbookPr")?.attrs.date1904 ?? "");

  const blocks: Block[] = [];
  const lost = new Set(["colors and fonts", "column widths"]);
  let cells = 0;
  let widest = 1;
  for (const sheet of children(child(workbook, "sheets"), "sheet")) {
    if (sheet.attrs.state && sheet.attrs.state !== "visible") {
      lost.add("hidden sheets");
      continue;
    }
    const target = rels.get(sheet.attrs["r:id"])?.target;
    const root: XmlNode | undefined = target ? child(await pack.xml(target), "worksheet") : undefined;
    if (!root) continue;
    if (child(root, "mergeCells")) lost.add("merged cells");
    if (child(root, "drawing")) lost.add("charts and pictures");
    const rows: Map<number, string>[] = [];
    for (const row of children(child(root, "sheetData"), "row")) {
      const found = new Map<number, string>();
      let column = -1;
      for (const cell of children(row, "c")) {
        column = cell.attrs.r ? columnOf(cell.attrs.r) : column + 1;
        const type = cell.attrs.t;
        const raw = textOf(child(cell, "v"));
        let text = raw;
        if (type === "s") text = shared[Number(raw)] ?? "";
        else if (type === "inlineStr") text = descendants(child(cell, "is"), "t").map(textOf).join("");
        else if (type === "b") text = raw === "1" ? "TRUE" : "FALSE";
        else if (raw && type !== "str" && type !== "e" && type !== "d") {
          const format = formats[Number(cell.attrs.s ?? 0)] ?? 0;
          text = showNumber(raw, format, codes.get(format) ?? "", from1904);
        }
        if (child(cell, "f") && !raw) lost.add("formulas that were never calculated");
        if (text && column >= 0 && column < 16384) found.set(column, text);
      }
      if (found.size) rows.push(found);
      cells += found.size;
      if (cells > MOST_CELLS)
        throw new ToolError("too_large", `${name} has more than ${MOST_CELLS.toLocaleString("en")} filled cells.`, {
          fix: "Save the part you need in a smaller workbook.",
        });
    }
    // Columns that are empty in every row are left out.
    const used = [...new Set(rows.flatMap((row) => [...row.keys()]))].sort((a, b) => a - b);
    if (used.length > 30)
      throw new ToolError("too_large", `The sheet “${sheet.attrs.name}” has ${used.length} columns, too many for a page.`, {
        fix: "Keep at most 30 columns, or export the sheet as CSV.",
      });
    if (blocks.length) blocks.push({ type: "page" });
    blocks.push({ type: "heading", level: 2, spans: [{ text: sheet.attrs.name ?? "Sheet" }] });
    widest = Math.max(widest, used.length);
    if (!rows.length) blocks.push({ type: "paragraph", spans: [{ text: "This sheet is empty.", i: true }], quote: 0 });
    else
      blocks.push({
        type: "table",
        header: false,
        rows: rows.map((row) => used.map((column): Span[] => (row.has(column) ? [{ text: row.get(column)! }] : []))),
      });
  }
  return { blocks, columns: widest, lost: [...lost] };
}
