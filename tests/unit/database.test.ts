import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import { describe as group, expect, it } from "vitest";
import { describe, importCsv, MOST_ROWS, open, run, toBytes } from "@/engine/database/database";
import { SAMPLE_SQL } from "@/engine/database/sample";

const sqlite3 = await sqlite3InitModule();

group("SQL playground", () => {
  it("runs a script, keeping each answer apart", () => {
    const db = open(sqlite3);
    const ran = run(sqlite3, db, SAMPLE_SQL);
    expect(ran.results).toEqual([{ columns: ["month", "revenue"], rows: [["2026-01", 300], ["2026-02", 555], ["2026-03", 780]], cut: false }]);
    expect(ran.changes).toBe(6);
    const two = run(sqlite3, db, "select ';' as a; -- b;\nselect 1 as a;;\n/* end */");
    expect(two.results.map((r) => r.rows)).toEqual([[[";"]], [[1]]]);
    expect(run(sqlite3, db, `with recursive n(i) as (select 1 union all select i + 1 from n where i < ${MOST_ROWS + 5}) select i from n`).results[0]!.cut).toBe(true);
    expect(() => run(sqlite3, db, "select * from missing")).toThrow("no such table");
    db.close();
  });

  it("imports CSV with types, and survives being saved and opened", () => {
    const db = open(sqlite3);
    expect(importCsv(db, "my sales.2026", 'code,qty,price,note\n007,2,"1,200.5",a\n008,3,4,')).toEqual({ table: "my_sales_2026", rows: 2 });
    expect(importCsv(db, "my sales 2026", "a\n1").table).toBe("my_sales_2026_2");
    const again = open(sqlite3, toBytes(sqlite3, db));
    expect(describe(again)[0]).toMatchObject({ name: "my_sales_2026", rows: 2, columns: [{ name: "code", type: "TEXT" }, { name: "qty", type: "INTEGER" }, { name: "price", type: "REAL" }, { name: "note", type: "TEXT" }] });
    expect(run(sqlite3, again, "select * from my_sales_2026").results[0]!.rows[0]).toEqual(["007", 2, 1200.5, "a"]);
    run(sqlite3, again, "insert into my_sales_2026 (qty) values (9)");
    expect(describe(again)[0]!.rows).toBe(3);
    expect(() => open(sqlite3, new TextEncoder().encode("not a database at all, just words ".repeat(20)))).toThrow();
  });
});
