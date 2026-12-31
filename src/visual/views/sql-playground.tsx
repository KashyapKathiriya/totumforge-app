"use client";
import { BarChart3, Database, Download, FileUp, Play, Square, Table2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { openDatabase, quoteName, SAMPLE_SQL, type Answer, type Ask, type Cell, type Result, type TableInfo } from "@/bridge/database";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Textarea } from "@/visual/components/ui/textarea";
import { chooseFiles, downloadFile, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { fileStore, slot } from "@/visual/workspace/files";
import { drawChart } from "./chart-svg";
import { isRecord } from "./saved";
import "./sql-playground.css";

interface Saved {
  sql: string;
  /** The database itself, or nothing while it is empty. */
  bytes: Uint8Array | null;
}

const store = fileStore(
  "sqlplayground",
  (value): Saved =>
    isRecord(value)
      ? { sql: typeof value.sql === "string" ? value.sql : SAMPLE_SQL, bytes: value.bytes instanceof Uint8Array ? value.bytes : null }
      : { sql: SAMPLE_SQL, bytes: null },
  (): Saved => ({ sql: SAMPLE_SQL, bytes: null }),
);
const EMPTY: Saved = { sql: "", bytes: null };
const WRONG = (error: unknown) => (error instanceof Error ? error.message : String(error));

const csv = ({ columns, rows }: Result) =>
  [columns, ...rows.map((row) => row.map((cell) => (cell === null ? "" : String(cell))))]
    .map((row) => row.map((cell) => (/[",\n\r]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(","))
    .join("\n");

export default function SqlPlayground() {
  const { sql } = useStore(store, EMPTY);
  const engine = useRef<ReturnType<typeof openDatabase> | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [shown, setShown] = useState(0);
  const [note, setNote] = useState<{ text: string; bad?: boolean }>({ text: "Opening the database…" });
  const [busy, setBusy] = useState(true);

  const take = useCallback((answer: Answer) => {
    setTables(answer.tables);
    if (answer.bytes) store.set((saved) => ({ ...saved, bytes: answer.tables.length ? answer.bytes! : null }));
    if (answer.tooBig) toast("The database is over 20 MB, so changes to it are not saved. Download it to keep them.");
  }, []);

  /** Starts a worker on what was last saved. */
  const start = useCallback(async () => {
    const next = openDatabase();
    engine.current = next;
    try {
      take(await next.ask({ type: "open", bytes: store.get().bytes }));
      setNote({ text: "Ready. Ctrl+Enter runs the query." });
    } catch (error) {
      if (engine.current === next) setNote({ text: WRONG(error), bad: true });
    }
    if (engine.current === next) setBusy(false);
  }, [take]);

  const close = useCallback(() => {
    engine.current?.stop();
    engine.current = null;
  }, []);
  useEffect(() => {
    let live = true;
    // After the effect, and only once when React runs it twice while developing.
    void Promise.resolve().then(() => {
      if (live) void start();
    });
    return () => {
      live = false;
      close();
    };
  }, [start, close]);

  const ask = async (message: Ask) => {
    const current = engine.current;
    if (!current) return null;
    setBusy(true);
    try {
      const answer = await current.ask(message);
      take(answer);
      return answer;
    } catch (error) {
      if (engine.current === current) setNote({ text: WRONG(error), bad: true });
      return null;
    } finally {
      if (engine.current === current) setBusy(false);
    }
  };

  const run = async (text?: string) => {
    if (busy) return;
    const area = box.current!;
    const selected = area.value.slice(area.selectionStart, area.selectionEnd);
    const answer = await ask({ type: "run", sql: text ?? (selected.trim() ? selected : sql) });
    if (!answer) return;
    if (answer.failed) {
      setResults([]);
      setNote({ text: answer.failed, bad: true });
      return;
    }
    const ran = answer.ran!;
    setResults(ran.results);
    setShown(Math.max(0, ran.results.length - 1));
    const changed = ran.changes ? `${ran.changes.toLocaleString("en")} ${ran.changes === 1 ? "row" : "rows"} changed. ` : "";
    setNote({ text: `${changed}Ran in ${ran.ms} ms.` });
  };
  const stop = () => {
    engine.current?.stop();
    setNote({ text: "Stopped. The database is as it was before that run.", bad: true });
    setBusy(true);
    void start();
  };

  const importFile = () =>
    chooseFiles({ accept: ".csv,.tsv,.txt,.sqlite,.sqlite3,.db" }, ([file]) => {
      if (!file) return;
      if (file.blob.size > 20 * 1024 * 1024) return toast("That file is over 20 MB.");
      const stem = file.name.replace(/\.[^.]+$/, "");
      if (/\.(sqlite3?|db)$/i.test(file.name))
        return void file.blob.arrayBuffer().then(async (buffer) => {
          const bytes = new Uint8Array(buffer);
          const answer = await ask({ type: "open", bytes });
          if (!answer) return;
          store.set((saved) => ({ ...saved, bytes }));
          setResults([]);
          setNote({ text: `Opened ${file.name}.` });
        });
      void file.blob.text().then(async (text) => {
        const answer = await ask({ type: "import", name: stem, text });
        if (!answer?.imported) return;
        const { table, rows } = answer.imported;
        setNote({ text: `Imported ${rows.toLocaleString("en")} rows into ${table}.` });
        store.set((saved) => ({ ...saved, sql: `SELECT * FROM ${quoteName(table)} LIMIT 100;` }));
      });
    });

  const name = () => (slot("sqlplayground").get()?.name ?? "database").replace(/[\\/:*?"<>|\n]+/g, " ").trim() || "database";
  const saveDatabase = () => {
    const bytes = store.get().bytes;
    if (!bytes) return toast("The database is empty.");
    downloadFile({ name: `${name()}.sqlite`, blob: new Blob([new Uint8Array(bytes)], { type: "application/vnd.sqlite3" }) });
  };
  const peek = (table: string) => {
    const query = `SELECT * FROM ${quoteName(table)} LIMIT 100;`;
    store.set((saved) => ({ ...saved, sql: query }));
    void run(query);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void run();
    }
  };
  useActiveTool({ slug: "sql-playground", copy: () => sql, download: saveDatabase });
  const result = results[shown];

  return (
    <div className="view sq">
      <div className="sq-bar">
        {busy ? (
          <Button icon={Square} onClick={stop}>
            Stop
          </Button>
        ) : (
          <Button variant="default" icon={Play} onClick={() => void run()}>
            Run
          </Button>
        )}
        <span className="grow" />
        <Button icon={FileUp} disabled={busy} onClick={importFile}>
          Import CSV or database
        </Button>
        <Button icon={Download} onClick={saveDatabase}>
          .sqlite
        </Button>
      </div>
      <div className="sq-main">
        <nav className="sq-side" aria-label="Tables">
          {!tables.length && <p className="caption">No tables yet. Run the sample or import a CSV file.</p>}
          <ul>
            {tables.map((table) => (
              <li key={table.name}>
                <div className="sq-table">
                  <button type="button" disabled={busy} onClick={() => peek(table.name)}>
                    {table.kind === "view" ? <Database aria-hidden /> : <Table2 aria-hidden />}
                    <span>{table.name}</span>
                    <span className="num">{table.rows?.toLocaleString("en")}</span>
                  </button>
                  <IconButton
                    label={`Delete ${table.name}`}
                    icon={Trash2}
                    disabled={busy}
                    onClick={() => {
                      const before = store.get().bytes;
                      void ask({ type: "run", sql: `DROP ${table.kind === "view" ? "VIEW" : "TABLE"} ${quoteName(table.name)};` }).then((answer) => {
                        if (!answer) return;
                        if (answer.failed) return setNote({ text: answer.failed, bad: true });
                        toast(`Deleted “${table.name}”`, () => {
                          store.set((saved) => ({ ...saved, bytes: before }));
                          void ask({ type: "open", bytes: before });
                        });
                      });
                    }}
                  />
                </div>
                <ul className="sq-columns">
                  {table.columns.map((column) => (
                    <li key={column.name}>
                      <span>{column.name}</span>
                      <span>
                        {column.type}
                        {column.key ? " key" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sq-work">
          <Textarea
            ref={box}
            className="sq-source"
            aria-label="SQL"
            rows={10}
            value={sql}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onKeyDown={onKey}
            onChange={(event) => store.set((saved) => ({ ...saved, sql: event.target.value }))}
          />
          <p className="sq-note" role="status" data-bad={note.bad || undefined}>
            {note.text}
          </p>
          {result && <Answered key={results.length} results={results} shown={shown} onShow={setShown} result={result} name={name} />}
        </div>
      </div>
    </div>
  );
}

const cellText = (cell: Cell) => (cell === null ? "NULL" : String(cell));

function Answered({ results, shown, onShow, result, name }: { results: Result[]; shown: number; onShow: (index: number) => void; result: Result; name: () => string }) {
  const [charted, setCharted] = useState(false);
  return (
    <section className="sq-answer" aria-label="Result">
      <div className="sq-facts">
        {results.length > 1 && (
          <span className="sq-picks" role="group" aria-label="Results">
            {results.map((_, index) => (
              <Button key={index} variant="ghost" aria-pressed={index === shown} onClick={() => onShow(index)}>
                Result {index + 1}
              </Button>
            ))}
          </span>
        )}
        <span className="num">
          {result.cut ? "First " : ""}
          {result.rows.length.toLocaleString("en")} {result.rows.length === 1 ? "row" : "rows"}
        </span>
        <span className="grow" />
        <Button icon={BarChart3} aria-pressed={charted} disabled={!result.rows.length} onClick={() => setCharted(!charted)}>
          Chart
        </Button>
        <Button icon={Download} onClick={() => downloadText(csv(result), `${name()}.csv`)}>
          CSV
        </Button>
      </div>
      {charted && result.rows.length > 0 && <Charted key={shown} result={result} />}
      <div className="sq-grid" tabIndex={0} role="region" aria-label="Rows">
        <table>
          <thead>
            <tr>
              {result.columns.map((column, i) => (
                <th key={i} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.slice(0, 500).map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} data-kind={cell === null ? "null" : typeof cell}>
                    {cellText(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.rows.length > 500 && <p className="caption">The first 500 rows are shown. The CSV has all {result.rows.length.toLocaleString("en")}.</p>}
    </section>
  );
}

function Charted({ result }: { result: Result }) {
  const numeric = result.columns.map((_, i) => i).filter((i) => result.rows.some((row) => typeof row[i] === "number"));
  const [type, setType] = useState<"bar" | "line" | "scatter">("bar");
  const [x, setX] = useState(0);
  const [y, setY] = useState(numeric.find((i) => i !== 0) ?? numeric[0] ?? 0);
  const chart = useMemo(() => {
    try {
      const data = { header: result.columns, rows: result.rows.map((row) => row.map((cell) => (cell === null ? "" : String(cell)))) };
      return drawChart(data, { type, x, y: [y], title: "", bins: 10 });
    } catch (error) {
      return { svg: "", notes: [WRONG(error)] };
    }
  }, [result, type, x, y]);
  const columns = result.columns.map((column, i) => (
    <option key={i} value={i}>
      {column}
    </option>
  ));
  return (
    <div className="sq-chart">
      <div className="sq-facts">
        <Select value={type} aria-label="Chart type" onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="bar">Bar</option>
          <option value="line">Line</option>
          <option value="scatter">Scatter</option>
        </Select>
        <Select value={x} aria-label="Along the bottom" onChange={(e) => setX(Number(e.target.value))}>
          {columns}
        </Select>
        <Select value={y} aria-label="Values" onChange={(e) => setY(Number(e.target.value))}>
          {columns}
        </Select>
      </div>
      {/* The chart is drawn by the app, with every label escaped. */}
      {chart.svg && <div className="sq-sheet" dangerouslySetInnerHTML={{ __html: chart.svg }} />}
      {chart.notes.map((text) => (
        <p key={text} className="caption">
          {text}
        </p>
      ))}
    </div>
  );
}
