/** Holds the open database. One request at a time; the page ends this worker to stop a query. */
import sqlite3InitModule, { type Database, type Sqlite3Static } from "@sqlite.org/sqlite-wasm";
import { describe, importCsv, MOST_BYTES, open, run, toBytes, type Ran } from "@/engine/database/database";
import type { Ask, Reply } from "./database";

let sqlite: Promise<Sqlite3Static> | null = null;
let db: Database | null = null;

self.onmessage = async ({ data }: MessageEvent<Ask & { id: number }>) => {
  const reply = (message: Reply) => self.postMessage({ id: data.id, ...message });
  try {
    const sqlite3 = await (sqlite ??= sqlite3InitModule());
    if (data.type === "open") {
      const next = open(sqlite3, data.bytes);
      db?.close();
      db = next;
    }
    db ??= open(sqlite3);
    let ran: Ran | undefined;
    let imported: { table: string; rows: number } | undefined;
    let failed: string | undefined;
    if (data.type === "run") {
      try {
        ran = run(sqlite3, db, data.sql);
      } catch (error) {
        // Statements before the one that failed have still happened.
        failed = error instanceof Error ? error.message.replace(/^SQLITE_\w+: sqlite3 result code \d+: /, "") : String(error);
      }
    }
    if (data.type === "import") imported = importCsv(db, data.name, data.text);
    const bytes = data.type === "open" ? undefined : toBytes(sqlite3, db);
    reply({ ok: true, ran, imported, failed, tables: describe(db), bytes: bytes && bytes.byteLength <= MOST_BYTES ? bytes : undefined, tooBig: !!bytes && bytes.byteLength > MOST_BYTES });
  } catch (error) {
    reply({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
