/**
 * A SQLite database held in memory: running statements, describing what is in it and bringing tables in.
 * The SQLite build is handed in, so that this runs the same in a worker, a test or a server.
 */
import type { Database, Sqlite3Static } from "@sqlite.org/sqlite-wasm";
import { columnType, parseRecords, uniqueNames, padRows, widthOf, parseNumber, isBlankRow } from "../core/table";

export type Cell = string | number | null;
export interface Result {
  columns: string[];
  rows: Cell[][];
  /** There were more rows than are kept. */
  cut: boolean;
}
export interface Ran {
  results: Result[];
  changes: number;
  ms: number;
}
export interface TableInfo {
  name: string;
  kind: "table" | "view";
  rows: number | null;
  columns: { name: string; type: string; key: boolean }[];
}

export const MOST_ROWS = 2_000;
export const MOST_BYTES = 20 * 1024 * 1024;

export const quoteName = (name: string) => `"${name.replaceAll('"', '""')}"`;

const toCell = (value: unknown): Cell => {
  if (value === null || typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "bigint") return value.toString();
  return `(${(value as Uint8Array).byteLength} bytes)`;
};

export function open(sqlite3: Sqlite3Static, bytes?: Uint8Array | null): Database {
  const db = new sqlite3.oo1.DB(":memory:", "c");
  if (bytes?.byteLength) {
    const pointer = sqlite3.wasm.allocFromTypedArray(bytes);
    const flags = sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE;
    db.checkRc(sqlite3.capi.sqlite3_deserialize(db.pointer!, "main", pointer, bytes.byteLength, bytes.byteLength, flags));
    // A file that is not a database is only found out when it is first read.
    db.exec("SELECT count(*) FROM sqlite_schema");
  }
  return db;
}

export const toBytes = (sqlite3: Sqlite3Static, db: Database): Uint8Array<ArrayBuffer> => new Uint8Array(sqlite3.capi.sqlite3_js_db_export(db));

/** Runs every statement, keeping what each one that answers with rows gave. */
export function run(sqlite3: Sqlite3Static, db: Database, sql: string): Ran {
  const started = performance.now();
  const before = Number(sqlite3.capi.sqlite3_total_changes(db));
  const results: Result[] = [];
  const bytes = new TextEncoder().encode(sql);
  // One statement at a time, so that two with the same columns stay apart.
  let rest = sql;
  while (rest.trim()) {
    const next = splitFirst(sqlite3, rest);
    rest = next.rest;
    if (!next.statement) continue;
    const statement = db.prepare(next.statement);
    try {
      const width = statement.columnCount;
      const result: Result = { columns: width ? statement.getColumnNames() : [], rows: [], cut: false };
      while (statement.step()) {
        if (result.rows.length === MOST_ROWS) {
          result.cut = true;
          break;
        }
        result.rows.push(Array.from({ length: width }, (_, i) => toCell(statement.get(i))));
      }
      if (width) results.push(result);
    } finally {
      statement.finalize();
    }
  }
  if (!bytes.length) return { results, changes: 0, ms: 0 };
  return { results, changes: Number(sqlite3.capi.sqlite3_total_changes(db)) - before, ms: Math.round(performance.now() - started) };
}

/** The first statement of a script, found with SQLite's own test for where one ends. */
function splitFirst(sqlite3: Sqlite3Static, sql: string): { statement: string; rest: string } {
  for (let end = sql.indexOf(";"); end >= 0; end = sql.indexOf(";", end + 1)) {
    const statement = sql.slice(0, end + 1);
    if (sqlite3.capi.sqlite3_complete(statement)) return { statement: meaningful(statement), rest: sql.slice(end + 1) };
  }
  return { statement: meaningful(sql), rest: "" };
}

/** Empty when there is nothing but comments and semicolons, which SQLite will not prepare. */
const meaningful = (sql: string) => (sql.replace(/--[^\n]*|\/\*[\s\S]*?(\*\/|$)|;/g, "").trim() ? sql : "");

export function describe(db: Database): TableInfo[] {
  const found = db.selectArrays("SELECT name, type FROM sqlite_schema WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name") as [string, "table" | "view"][];
  return found.map(([name, kind]) => {
    const columns = (db.selectArrays("SELECT name, type, pk FROM pragma_table_info(?)", [name]) as [string, string, number][]).map(([column, type, key]) => ({
      name: column,
      type,
      key: key > 0,
    }));
    return { name, kind, columns, rows: kind === "table" ? Number(db.selectValue(`SELECT count(*) FROM ${quoteName(name)}`)) : null };
  });
}

/** A new table from CSV or TSV text whose first row names the columns. Gives back the name it got. */
export function importCsv(db: Database, wanted: string, text: string): { table: string; rows: number } {
  const records = parseRecords(text).records.filter((row) => !isBlankRow(row));
  if (!records.length) throw new Error("That file has no rows.");
  const width = widthOf(records);
  if (width > 500) throw new Error("A table can have up to 500 columns here.");
  if (width * records.length > 2_000_000) throw new Error("That file has over 2 million cells.");
  const [header, ...rows] = padRows(records, width);
  const names = uniqueNames(header!, true);

  const base = wanted.replace(/[^\p{L}\p{N}_]+/gu, "_").replace(/^_+|_+$/g, "") || "imported";
  const taken = new Set((db.selectValues("SELECT lower(name) FROM sqlite_schema") as string[]) ?? []);
  let table = base;
  for (let n = 2; taken.has(table.toLowerCase()); n++) table = `${base}_${n}`;

  const types = names.map((_, column) => {
    const type = columnType(rows.map((row) => row[column]!));
    return type === "integer" ? "INTEGER" : type === "number" ? "REAL" : "TEXT";
  });
  db.transaction(() => {
    db.exec(`CREATE TABLE ${quoteName(table)} (${names.map((name, i) => `${quoteName(name)} ${types[i]}`).join(", ")})`);
    const insert = db.prepare(`INSERT INTO ${quoteName(table)} VALUES (${names.map(() => "?").join(", ")})`);
    try {
      for (const row of rows) {
        insert.bind(row.map((cell, i) => (!cell.trim() ? null : types[i] === "TEXT" ? cell : (parseNumber(cell.trim()) ?? cell))));
        insert.stepReset();
      }
    } finally {
      insert.finalize();
    }
  });
  return { table, rows: rows.length };
}
