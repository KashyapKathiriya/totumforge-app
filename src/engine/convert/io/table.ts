/** Rows and columns: spreadsheets, delimited text, contacts and calendars. */
import { strToU8, zipSync } from "fflate";
import { ToolError, type EngineFile } from "../../core/contract";
import { child, children, descendants, openPackage, type XmlNode } from "../../core/ooxml";
import { parseNumber, parseRecords, readStamp, readTableFile, widthOf, writeTable } from "../../core/table";
import { openWorkbook } from "../../core/xlsx-read";
import type { Value } from "../../core/xlsx-value";
import { MOST_TEXT, writeWorkbook } from "../../core/xlsx-write";
import { XML_HEAD, xmlText } from "../../core/xml-text";
import type { Settings, Sheet } from "../hubs";

const MOST_CELLS = 1_000_000;
const tooManyCells = (name: string) => new ToolError("too_large", `${name} has over a million cells.`, { fix: "Convert it in smaller parts." });

/** Text as the value a spreadsheet would hold. */
export function typed(cell: string): Value {
  if (!cell) return null;
  const number = parseNumber(cell);
  // Long digit strings and leading zeros are codes. A number would change them.
  if (number !== null && cell.replace(/\D/g, "").length <= 15 && !/^\s*-?0\d/.test(cell)) return number;
  if (/^(true|false)$/i.test(cell)) return cell.toLowerCase() === "true";
  const stamp = readStamp(cell);
  if (stamp && !stamp.zone && !stamp.fraction && cell >= "1900-03-01") {
    const serial = (Date.parse(`${cell.trim().replace(" ", "T")}${stamp.time ? "Z" : ""}`) - Date.UTC(1899, 11, 30)) / 86400000;
    return { kind: stamp.time ? "datetime" : "date", text: cell.trim(), serial };
  }
  return cell;
}

export const asText = (value: Value) =>
  value === null ? "" : typeof value === "object" ? value.text : typeof value === "boolean" ? (value ? "TRUE" : "FALSE") : String(value);

/* ---------- ODS ---------- */

async function readOds(file: EngineFile): Promise<Sheet[]> {
  const fix = "Add an .ods spreadsheet.";
  const pack = await openPackage(file, fix);
  const body = child(child(await pack.xml("content.xml"), "document-content"), "body", "spreadsheet");
  if (!body) throw new ToolError("unsupported_format", `${file.name} is not a spreadsheet.`, { fix });
  let cells = 0;
  const paragraph = (node: XmlNode): string =>
    !node.name ? node.text : node.name === "s" ? " ".repeat(Math.min(100, Number(node.attrs["text:c"] ?? 1))) : node.name === "tab" ? "\t" : node.children.map(paragraph).join("");
  return children(body, "table").map((table) => {
    const rows: Value[][] = [];
    // Empty rows and cells are only kept when something follows them: sheets end in millions of them.
    let blankRows = 0;
    for (const row of descendants(table, "table-row")) {
      const values: Value[] = [];
      let blank = 0;
      for (const cell of row.children.filter((one) => one.name === "table-cell" || one.name === "covered-table-cell")) {
        const repeat = Number(cell.attrs["table:number-columns-repeated"] ?? 1);
        const type = cell.attrs["office:value-type"];
        const text = children(cell, "p").map(paragraph).join("\n");
        const value: Value =
          type === "float" || type === "currency" || type === "percentage" ? Number(cell.attrs["office:value"]) : type === "boolean" ? cell.attrs["office:boolean-value"] === "true" : type === "date" ? typed(cell.attrs["office:date-value"] ?? text) : text || null;
        if (value === null) {
          blank += repeat;
          continue;
        }
        if ((cells += blank + repeat) > MOST_CELLS) throw tooManyCells(file.name);
        for (; blank; blank--) values.push(null);
        for (let i = 0; i < repeat; i++) values.push(value);
      }
      const repeat = Number(row.attrs["table:number-rows-repeated"] ?? 1);
      if (!values.length) {
        blankRows += repeat;
        continue;
      }
      if ((cells += blankRows + (repeat - 1) * values.length) > MOST_CELLS) throw tooManyCells(file.name);
      for (; blankRows; blankRows--) rows.push([]);
      for (let i = 0; i < repeat; i++) rows.push(values);
    }
    return { name: table.attrs["table:name"] ?? "Sheet", rows };
  });
}

const ODS = "application/vnd.oasis.opendocument.spreadsheet";

function writeOds(sheets: Sheet[]): Uint8Array<ArrayBuffer> {
  const cell = (value: Value) => {
    if (value === null) return "<table:table-cell/>";
    const attrs =
      typeof value === "number"
        ? `office:value-type="float" office:value="${value}"`
        : typeof value === "boolean"
          ? `office:value-type="boolean" office:boolean-value="${value}"`
          : typeof value === "object" && (value.kind === "date" || value.kind === "datetime")
            ? `office:value-type="date" office:date-value="${value.text.replace(" ", "T")}"`
            : 'office:value-type="string"';
    return `<table:table-cell ${attrs}>${asText(value).split("\n").map((line) => `<text:p>${xmlText(line)}</text:p>`).join("")}</table:table-cell>`;
  };
  const tables = sheets
    .map(
      (sheet) =>
        `<table:table table:name="${xmlText(sheet.name)}"><table:table-column table:number-columns-repeated="${Math.max(1, widthOf(sheet.rows as string[][]))}"/>${sheet.rows
          .map((row) => `<table:table-row>${row.length ? row.map(cell).join("") : "<table:table-cell/>"}</table:table-row>`)
          .join("")}</table:table>`,
    )
    .join("");
  const ns = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2"';
  return zipSync({
    mimetype: [strToU8(ODS), { level: 0 }],
    "content.xml": strToU8(`${XML_HEAD}<office:document-content ${ns}><office:body><office:spreadsheet>${tables}</office:spreadsheet></office:body></office:document-content>`),
    "META-INF/manifest.xml": strToU8(
      `${XML_HEAD}<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${ODS}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>`,
    ),
  }) as Uint8Array<ArrayBuffer>;
}

/* ---------- vCard and iCalendar ---------- */

/** Both are lines of "NAME;params:value", with long lines folded onto the next. */
const contentLines = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/\n[ \t]/g, "")
    .split("\n")
    .flatMap((line) => {
      const match = /^(?:[\w-]+\.)?([\w-]+)((?:;(?:"[^"]*"|[^:;"])*)*):(.*)$/.exec(line);
      return match ? [{ name: match[1].toUpperCase(), params: match[2].toUpperCase(), value: match[3] }] : [];
    });
const unescapeValue = (value: string) => value.replace(/\\([nN,;\\])/g, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));
const escapeValue = (value: string) => value.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

function records(text: string, block: string, columns: [string, string[]][]): Value[][] {
  const out: Map<string, string[]>[] = [];
  let current: Map<string, string[]> | null = null;
  let depth = 0;
  for (const { name, value } of contentLines(text)) {
    if (name === "BEGIN" && value.toUpperCase() === block) current = new Map();
    else if (name === "BEGIN" && current) depth++;
    else if (name === "END" && value.toUpperCase() === block && current) {
      out.push(current);
      current = null;
    } else if (name === "END" && current) depth--;
    else if (current && !depth) current.set(name, [...(current.get(name) ?? []), value]);
  }
  return [
    columns.map(([title]) => title),
    ...out.map((record) =>
      columns.map(([, names]) => {
        const values = names.flatMap((name) => record.get(name) ?? []);
        return values.map((value) => (names[0] === "ORG" ? unescapeValue(value.replace(/;+$/, "")) : unescapeValue(value))).join("; ") || null;
      }),
    ),
  ];
}

const CONTACT: [string, string[]][] = [
  ["Name", ["FN"]],
  ["Email", ["EMAIL"]],
  ["Phone", ["TEL"]],
  ["Organization", ["ORG"]],
  ["Title", ["TITLE"]],
  ["Website", ["URL"]],
  ["Note", ["NOTE"]],
];

const stampText = (raw: string) => {
  const match = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/.exec(raw);
  if (!match) return raw;
  const [, y, m, d, h, min, s, z] = match;
  return h ? `${y}-${m}-${d} ${h}:${min}:${s}${z ? "Z" : ""}` : `${y}-${m}-${d}`;
};

function readIcs(text: string): Value[][] {
  const rows = records(text, "VEVENT", [
    ["Title", ["SUMMARY"]],
    ["Start", ["DTSTART"]],
    ["End", ["DTEND"]],
    ["Location", ["LOCATION"]],
    ["Description", ["DESCRIPTION"]],
    ["Repeats", ["RRULE"]],
  ]);
  return rows.map((row, i) => (i ? row.map((value, column) => (column === 1 || column === 2) && value ? stampText(String(value)) : value) : row));
}

/** The first column whose title is one of these. */
const columnOf = (header: string[], ...names: string[]) => header.findIndex((title) => names.includes(title.trim().toLowerCase()));

function table(sheet: Sheet, need: string, ...wanted: string[][]) {
  const [header = [], ...rows] = sheet.rows.map((row) => row.map(asText));
  const at = wanted.map((names) => columnOf(header, ...names));
  if (at[0] < 0) throw new ToolError("invalid_input", `There is no “${need}” column.`, { fix: `Give the first row a column called ${need}.` });
  return rows.filter((row) => row.some(Boolean)).map((row) => at.map((column) => (column < 0 ? "" : (row[column] ?? "").trim())));
}

function writeVcard(sheet: Sheet): string {
  return table(sheet, "Name", ["name", "full name"], ["email", "e-mail"], ["phone", "telephone", "mobile"], ["organization", "company"], ["title", "job title"], ["website", "url"], ["note", "notes"])
    .map((values) => {
      const [name, email, phone, org, title, url, note] = values.map(escapeValue);
      const family = name.split(" ").length > 1 ? name.split(" ").at(-1)! : "";
      const given = family ? name.slice(0, -family.length).trim() : name;
      return ["BEGIN:VCARD", "VERSION:3.0", `FN:${name}`, `N:${family};${given};;;`, email && `EMAIL:${email}`, phone && `TEL:${phone}`, org && `ORG:${org}`, title && `TITLE:${title}`, url && `URL:${url}`, note && `NOTE:${note}`, "END:VCARD"].filter(Boolean).join("\r\n");
    })
    .join("\r\n")
    .concat("\r\n");
}

function writeIcs(sheet: Sheet): string {
  const stamp = (value: string, row: number) => {
    const match = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?(Z?))?$/.exec(value);
    if (!match) throw new ToolError("invalid_input", `Row ${row} has a date that cannot be read: “${value}”.`, { fix: "Write dates as 2026-03-09 or 2026-03-09 14:30." });
    const [, y, m, d, h, min, s = "00", z = ""] = match;
    return h ? `:${y}${m}${d}T${h}${min}${s}${z}` : `;VALUE=DATE:${y}${m}${d}`;
  };
  const events = table(sheet, "Title", ["title", "summary", "subject"], ["start", "start date", "date"], ["end", "end date"], ["location"], ["description", "notes"]).map(([title, start, end, location, description], i) =>
    [
      "BEGIN:VEVENT",
      `UID:totumforge-${i + 1}-${start.replace(/\W/g, "")}@local`,
      "DTSTAMP:20000101T000000Z",
      `DTSTART${stamp(start, i + 2)}`,
      end && `DTEND${stamp(end, i + 2)}`,
      `SUMMARY:${escapeValue(title)}`,
      location && `LOCATION:${escapeValue(location)}`,
      description && `DESCRIPTION:${escapeValue(description)}`,
      "END:VEVENT",
    ]
      .filter(Boolean)
      .join("\r\n"),
  );
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TotumForge//Converter//EN", ...events, "END:VCALENDAR", ""].join("\r\n");
}

/* ---------- LaTeX and SQL ---------- */

const latex = (value: string) =>
  value.replace(/[\\&%$#_{}~^]|\n/g, (c) => (c === "\n" ? " " : c === "\\" ? "\\textbackslash{}" : c === "~" ? "\\textasciitilde{}" : c === "^" ? "\\textasciicircum{}" : `\\${c}`));

function writeLatex(sheet: Sheet): string {
  const width = Math.max(1, widthOf(sheet.rows as string[][]));
  const rows = sheet.rows.map((row) => `  ${Array.from({ length: width }, (_, i) => latex(asText(row[i] ?? null))).join(" & ")} \\\\`);
  const columns = Array.from({ length: width }, (_, i) => (sheet.rows.slice(1).every((row) => row[i] == null || typeof row[i] === "number") ? "r" : "l")).join("");
  return [`\\begin{tabular}{${columns}}`, "  \\hline", rows[0] ?? "", "  \\hline", ...rows.slice(1), "  \\hline", "\\end{tabular}", ""].join("\n");
}

function writeSql(sheet: Sheet, name: string): string {
  const quote = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const [header = [], ...rows] = sheet.rows;
  const width = widthOf(sheet.rows as string[][]);
  const columns = Array.from({ length: width }, (_, i) => asText(header[i] ?? null).trim() || `column_${i + 1}`);
  const value = (cell: Value) => (cell === null ? "NULL" : typeof cell === "number" ? String(cell) : typeof cell === "boolean" ? (cell ? "TRUE" : "FALSE") : `'${asText(cell).replace(/'/g, "''")}'`);
  const table = quote(name.replace(/\W+/g, "_").toLowerCase() || "data");
  return rows.map((row) => `INSERT INTO ${table} (${columns.map(quote).join(", ")}) VALUES (${columns.map((_, i) => value(row[i] ?? null)).join(", ")});`).join("\n") + "\n";
}

/* ---------- The door ---------- */

export async function read(file: EngineFile, from: string): Promise<Sheet[]> {
  if (from === "excel") {
    const book = openWorkbook(new Uint8Array(await file.blob.arrayBuffer()), file.name);
    return book.names.map((_, i) => book.sheet(i));
  }
  if (from === "ods") return readOds(file);
  const text = await readTableFile(file);
  if (from === "vcard" || from === "ics") {
    const rows = from === "vcard" ? records(text, "VCARD", CONTACT) : readIcs(text);
    if (rows.length < 2) throw new ToolError("invalid_input", `${file.name} holds no ${from === "vcard" ? "contacts" : "events"}.`, { fix: `Add a ${from === "vcard" ? ".vcf" : ".ics"} file.` });
    return [{ name: from === "vcard" ? "Contacts" : "Events", rows }];
  }
  const { records: rows } = parseRecords(text, from === "tsv" ? "\t" : undefined);
  if (rows.length * widthOf(rows) > MOST_CELLS) throw tooManyCells(file.name);
  return [{ name: "Sheet1", rows: rows.map((row) => row.map(typed)) }];
}

export interface TablePart {
  /** Set when each sheet becomes a file of its own. */
  sheet?: string;
  body: BlobPart;
}

export function write(sheets: Sheet[], to: string, title: string, settings: Settings): TablePart[] {
  if (!sheets.some((sheet) => sheet.rows.some((row) => row.some((value) => value !== null && value !== ""))))
    throw new ToolError("invalid_input", "There are no rows to convert.", { fix: "Add a file with a table in it." });
  if (to === "excel") {
    if (sheets.some((sheet) => sheet.rows.some((row) => row.some((v) => typeof v === "string" && v.length > MOST_TEXT)))) settings.notes.add(`Long cells cut to ${MOST_TEXT} characters`);
    return [{ body: writeWorkbook(sheets) }];
  }
  if (to === "ods") return [{ body: writeOds(sheets) }];
  return sheets.map((sheet) => {
    const rows = () => {
      const width = widthOf(sheet.rows as string[][]);
      return sheet.rows.map((row) => Array.from({ length: width }, (_, i) => asText(row[i] ?? null)));
    };
    const body =
      to === "vcard" ? writeVcard(sheet) : to === "ics" ? writeIcs(sheet) : to === "latex" ? writeLatex(sheet) : to === "sql" ? writeSql(sheet, sheets.length > 1 ? sheet.name : title) : `${writeTable(rows(), to === "tsv" ? "\t" : ",")}\n`;
    return { sheet: sheets.length > 1 ? sheet.name : undefined, body };
  });
}
