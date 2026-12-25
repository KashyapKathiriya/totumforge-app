import { ToolError, type RunTool } from "../../core/contract";
import { columnType, readStamp, readTable, uniqueNames, type ColumnType } from "../../core/table";
import { count, textOutput } from "../../core/text";

type Dialect = "postgresql" | "mysql" | "sqlite" | "sqlserver";

const quoteName = (name: string, dialect: Dialect) => {
  const clean = name.replace(/\0/g, "");
  if (dialect === "mysql") return `\`${clean.replace(/`/g, "``")}\``;
  if (dialect === "sqlserver") return `[${clean.replace(/]/g, "]]")}]`;
  return `"${clean.replace(/"/g, '""')}"`;
};

const quoteText = (value: string, dialect: Dialect) => {
  let clean = value.replace(/\0/g, "");
  // MySQL reads backslashes as escapes unless told otherwise.
  if (dialect === "mysql") clean = clean.replace(/\\/g, "\\\\");
  const quoted = `'${clean.replace(/'/g, "''")}'`;
  return dialect === "sqlserver" && /[^\x20-\x7e\s]/.test(clean) ? `N${quoted}` : quoted;
};

interface Column {
  name: string;
  sql: string;
  literal: (cell: string) => string;
}

const INT32 = 2147483647n;
const INT64 = 9223372036854775807n;

function column(name: string, cells: string[], dialect: Dialect): Column {
  const filled = cells.map((cell) => cell.trim()).filter(Boolean);
  let type: ColumnType = columnType(filled);
  const text = (cell: string) => quoteText(cell, dialect);
  const plain = (cell: string) => cell.trim().replace(/,/g, "").replace(/^\+/, "");
  const pick = (values: Record<Dialect, string>) => values[dialect];

  if (type === "integer") {
    let large = 0n;
    for (const cell of filled) {
      const value = BigInt(plain(cell));
      const size = value < 0n ? -value - 1n : value;
      if (size > large) large = size;
    }
    if (dialect === "sqlite") {
      if (large <= INT64) return { name, sql: "INTEGER", literal: plain };
    } else if (large <= INT32) return { name, sql: dialect === "postgresql" ? "INTEGER" : "INT", literal: plain };
    else if (large <= INT64) return { name, sql: "BIGINT", literal: plain };
    const digits = String(large).length;
    const most = dialect === "mysql" ? 65 : dialect === "sqlserver" ? 38 : 1000;
    // SQLite would round a number this large, so it stays text there.
    if (dialect !== "sqlite" && digits <= most)
      return { name, sql: `${dialect === "postgresql" ? "NUMERIC" : "DECIMAL"}(${digits}, 0)`, literal: plain };
    type = "text";
  }
  if (type === "number") {
    const float = { postgresql: "DOUBLE PRECISION", mysql: "DOUBLE", sqlite: "REAL", sqlserver: "FLOAT" };
    if (dialect === "sqlite" || filled.some((cell) => /e/i.test(cell))) return { name, sql: pick(float), literal: plain };
    let whole = 1;
    let scale = 0;
    for (const cell of filled) {
      const [before, after = ""] = plain(cell).replace("-", "").split(".");
      whole = Math.max(whole, before.length);
      scale = Math.max(scale, after.length);
    }
    const precision = whole + scale;
    const fits = dialect === "mysql" ? precision <= 65 && scale <= 30 : precision <= (dialect === "sqlserver" ? 38 : 1000);
    const exact = `${dialect === "postgresql" ? "NUMERIC" : "DECIMAL"}(${precision}, ${scale})`;
    return { name, sql: fits ? exact : pick(float), literal: plain };
  }
  if (type === "boolean") {
    const bit = dialect === "sqlite" || dialect === "sqlserver";
    return {
      name,
      sql: pick({ postgresql: "BOOLEAN", mysql: "BOOLEAN", sqlite: "INTEGER", sqlserver: "BIT" }),
      literal: (cell) => (/^(true|yes)$/i.test(cell.trim()) ? (bit ? "1" : "TRUE") : bit ? "0" : "FALSE"),
    };
  }
  const trimmed = (cell: string) => text(cell.trim());
  if (type === "date") return { name, sql: dialect === "sqlite" ? "TEXT" : "DATE", literal: trimmed };
  if (type === "datetime") {
    const stamps = filled.map((cell) => readStamp(cell)!);
    const zones = stamps.filter((stamp) => stamp.zone).length;
    const fraction = stamps.reduce((most, stamp) => Math.max(most, stamp.fraction), 0);
    // Zoned and plain times do not mix, and MySQL takes no "Z" in a DATETIME.
    const usable = (zones === 0 || zones === stamps.length) && !(dialect === "mysql" && zones) && fraction <= (dialect === "sqlserver" ? 7 : 6);
    if (dialect !== "sqlite" && usable) {
      const sql = zones
        ? { postgresql: "TIMESTAMPTZ", mysql: "", sqlite: "", sqlserver: "DATETIMEOFFSET" }
        : { postgresql: "TIMESTAMP", mysql: fraction ? `DATETIME(${fraction})` : "DATETIME", sqlite: "", sqlserver: "DATETIME2" };
      return { name, sql: pick(sql), literal: trimmed };
    }
  }
  let longest = 0;
  let bytes = 0;
  const encoder = new TextEncoder();
  for (const cell of cells) {
    longest = Math.max(longest, cell.length);
    if (cell.length > 16_000) bytes = Math.max(bytes, encoder.encode(cell).length);
  }
  const sql = pick({
    postgresql: "TEXT",
    mysql: bytes > 65535 ? "LONGTEXT" : longest <= 255 ? `VARCHAR(${Math.max(1, longest)})` : "TEXT",
    sqlite: "TEXT",
    sqlserver: longest <= 4000 ? `NVARCHAR(${Math.max(1, longest)})` : "NVARCHAR(MAX)",
  });
  return { name, sql, literal: text };
}

const snake = (name: string) =>
  name
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1_$2")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "_")
    .replace(/^_+|_+$/g, "");

export const run: RunTool = (inputs, options) => {
  const { header, rows } = readTable(inputs.table);
  const dialect = String(options.dialect) as Dialect;
  if (header.length > 1000) throw new ToolError("too_large", "Tables up to 1,000 columns fit here.", { fix: "Keep fewer columns." });
  const table = String(options.name).trim() || "my_table";
  const target = table
    .split(".")
    .map((part) => quoteName(part, dialect))
    .join(".");
  const names = uniqueNames(options.snake ? header.map(snake) : header, true);
  const columns = names.map((name, i) =>
    column(
      name,
      rows.map((row) => row[i]),
      dialect,
    ),
  );
  const blanks = rows.length ? header.map((_, i) => rows.some((row) => !row[i].trim())) : header.map(() => true);
  const nulls = Boolean(options.nulls);
  const out: string[] = [];

  if (options.statements !== "insert") {
    const lines = columns.map((c, i) => `  ${quoteName(c.name, dialect)} ${c.sql}${nulls && blanks[i] ? "" : " NOT NULL"}`);
    out.push(`CREATE TABLE ${target} (\n${lines.join(",\n")}\n);`);
  }
  if (options.statements !== "create" && rows.length) {
    const values = rows.map((row) => `(${columns.map((c, i) => (row[i].trim() ? c.literal(row[i]) : nulls ? "NULL" : "''")).join(", ")})`);
    // SQL Server takes at most 1,000 rows in one statement.
    const size = Math.min(Number(options.batch), 1000);
    const into = `INSERT INTO ${target} (${columns.map((c) => quoteName(c.name, dialect)).join(", ")}) VALUES`;
    for (let at = 0; at < values.length; at += size) out.push(`${into}\n  ${values.slice(at, at + size).join(",\n  ")};`);
  }
  if (!out.length) throw new ToolError("invalid_input", "There are no rows to insert.", { fix: "Add rows under the headings." });

  // An empty string does not go into a number or date column.
  if (!nulls && columns.some((c, i) => blanks[i] && rows.length && !/CHAR|TEXT/.test(c.sql)))
    throw new ToolError("invalid_input", "Some number or date cells are blank, and an empty string does not fit there.", {
      fix: "Turn on “Blank cells are NULL”.",
    });
  return textOutput(out.join("\n\n"), [count(rows.length, "row"), count(columns.length, "column")]);
};
