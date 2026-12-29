"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Copy, Download, FileUp, Plus, Redo2, Undo2, X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { useLongText } from "@/visual/components/useLongText";
import { Button, IconButton } from "@/visual/components/controls";
import { chooseFiles, copyText, downloadText } from "@/visual/lib/output";
import { createStore } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { EngineFile } from "@/bridge";
import { change, fits, leave, MAX_COLUMNS, MAX_ROWS, MAX_TEXT, newGrid, readGrid, redo, search, sortBy, type, undo, writeGrid } from "./csv-grid";
import "./data-views.css";
import { Select } from "@/visual/components/Select";

const PAGE = 100;
const SEPARATORS: [string, string][] = [
  [",", "Comma"],
  ["\t", "Tab"],
  [";", "Semicolon"],
  ["|", "Pipe"],
];

// Kept while the app is open, so that a look at another tool loses nothing.
const store = createStore(
  newGrid(
    {
      header: ["part", "quantity", "price", "ordered"],
      rows: [
        ["Bar clamp", "4", "12.50", "2026-01-14"],
        ["Block plane", "1", "48.00", "2026-02-02"],
        ["Chisel, 12 mm", "6", "9.00", "2026-02-20"],
      ],
    },
    ",",
  ),
);

function open(text: string, name = "table.csv") {
  try {
    const { header, rows, delimiter, cut } = readGrid(text);
    const before = store.get();
    store.set(newGrid({ header, rows }, delimiter));
    toast(cut ? `Only the first ${MAX_ROWS.toLocaleString("en")} rows and ${MAX_COLUMNS} columns fit.` : `${name} opened`, () => store.set(before));
  } catch (error) {
    toast(error instanceof Error ? error.message : "That could not be read.");
  }
}

function addFiles([file]: EngineFile[]) {
  if (!file) return false;
  if (file.blob.size > MAX_TEXT) toast(`${file.name} is over 5 MB, too large to edit here.`);
  else
    void file.blob.text().then((text) => {
      if (text.includes("\0") || text.includes("\uFFFD")) toast(`${file.name} is not a UTF-8 text file.`);
      else open(text, file.name);
    });
  return true;
}

export default function CsvEditor() {
  const id = useId();
  const grid = useStore(store);
  const { header, rows, kinds, shown, sort, delimiter } = grid;
  const [page, setPage] = useState(0);
  const [source, setSource] = useState("");
  const long = useLongText(source, setSource);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const filtered = shown.length !== rows.length;

  const text = () => writeGrid(header, rows, delimiter);
  const copy = () => copyText(text(), "Table copied");
  const download = () => downloadText(text(), delimiter === "\t" ? "table.tsv" : "table.csv");
  useActiveTool({ slug: "csv-editor", copy, download, addFiles, setText: (pasted) => open(pasted, "Pasted table") });

  const addRow = () => {
    // A new row is blank, so the filter would hide it.
    store.set(search(change(store.get(), { header, rows: [...rows, header.map(() => "")] }), "", -1));
    setPage(Math.floor(rows.length / PAGE));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    const step = key === "z" ? (event.shiftKey ? redo : undo) : key === "y" ? redo : null;
    if (!step) return;
    event.preventDefault();
    store.set(step);
  };

  return (
    <div className="view">
      <div className="row wrap">
        <Button icon={FileUp} onClick={() => chooseFiles({ accept: ".csv,.tsv,.txt,text/csv,text/plain" }, addFiles)}>
          Open a file
        </Button>
        <Button icon={Undo2} disabled={!grid.past.length} onClick={() => store.set(undo)}>
          Undo
        </Button>
        <Button icon={Redo2} disabled={!grid.future.length} onClick={() => store.set(redo)}>
          Redo
        </Button>
        <span className="caption num" role="status">
          {filtered ? `${shown.length.toLocaleString("en")} of ` : ""}
          {rows.length.toLocaleString("en")} rows, {header.length} columns
        </span>
      </div>
      <div className="view-form">
        <label className="field wide">
          <span className="field-label">Filter</span>
          <Input
            type="search"
            value={grid.query}
            onChange={(event) => {
              store.set((now) => search(now, event.target.value, now.column));
              setPage(0);
            }}
          />
        </label>
        <label className="field narrow">
          <span className="field-label">In column</span>
          <Select
            className="input"
            value={grid.column}
            onChange={(event) => {
              store.set((now) => search(now, now.query, Number(event.target.value)));
              setPage(0);
            }}
          >
            <option value={-1}>Any</option>
            {header.map((name, i) => (
              <option key={i} value={i}>
                {name || `Column ${i + 1}`}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="table-scroll csv-grid" onKeyDown={onKeyDown}>
        <table className="table-grid" aria-label="Table cells">
          <thead>
            <tr>
              <td />
              {header.map((name, c) => (
                <th key={c} scope="col">
                  <div className="row">
                    <span className="caption grow">{kinds[c]}</span>
                    <IconButton
                      icon={sort?.column !== c ? ArrowUpDown : sort.down ? ArrowDown : ArrowUp}
                      label={`Sort by column ${c + 1}`}
                      onClick={() => store.set((now) => sortBy(now, c))}
                    />
                    <IconButton
                      icon={X}
                      label={`Delete column ${c + 1}`}
                      disabled={header.length === 1}
                      onClick={() =>
                        store.set((now) =>
                          change(now, {
                            header: now.header.filter((_, i) => i !== c),
                            rows: now.rows.map((row) => row.filter((_, i) => i !== c)),
                          }),
                        )
                      }
                    />
                  </div>
                  <Input
                    aria-label={`Heading of column ${c + 1}`}
                    value={name}
                    onChange={(event) => store.set((now) => type(now, -1, c, event.target.value))}
                    onBlur={() => store.set(leave)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.slice(at * PAGE, (at + 1) * PAGE).map((r) => (
              <tr key={r}>
                <th scope="row" className="caption num">
                  {r + 1}
                </th>
                {rows[r]?.map((cell, c) => (
                  <td key={c}>
                    <input
                      className={kinds[c] === "number" ? "input right" : "input"}
                      aria-label={`Row ${r + 1}, column ${c + 1}`}
                      aria-invalid={!fits(cell, kinds[c])}
                      value={cell}
                      onChange={(event) => store.set((now) => type(now, r, c, event.target.value))}
                      onBlur={() => store.set(leave)}
                    />
                  </td>
                ))}
                <td>
                  <IconButton
                    icon={X}
                    label={`Delete row ${r + 1}`}
                    onClick={() => store.set((now) => change(now, { header: now.header, rows: now.rows.filter((_, i) => i !== r) }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="row">
          <IconButton icon={ChevronLeft} label="Previous rows" disabled={at === 0} onClick={() => setPage(at - 1)} />
          <span className="caption num">
            Page {at + 1} of {pages}
          </span>
          <IconButton icon={ChevronRight} label="Next rows" disabled={at === pages - 1} onClick={() => setPage(at + 1)} />
        </div>
      )}

      <div className="row wrap">
        <Button icon={Plus} disabled={rows.length >= MAX_ROWS} onClick={addRow}>
          Add row
        </Button>
        <Button
          icon={Plus}
          disabled={header.length >= MAX_COLUMNS}
          onClick={() =>
            store.set((now) => change(now, { header: [...now.header, `column ${now.header.length + 1}`], rows: now.rows.map((row) => [...row, ""]) }))
          }
        >
          Add column
        </Button>
      </div>
      <div className="row wrap">
        <label className="row">
          <span className="caption">Separator</span>
          <Select className="input" value={delimiter} onChange={(event) => store.set((now) => ({ ...now, delimiter: event.target.value }))}>
            {SEPARATORS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <Button variant="default" icon={Download} onClick={download}>
          Download
        </Button>
        <Button icon={Copy} onClick={copy}>
          Copy
        </Button>
        {filtered && (
          <Button
            variant="ghost"
            onClick={() =>
              copyText(
                writeGrid(
                  header,
                  shown.map((i) => rows[i]),
                  delimiter,
                ),
                "Filtered rows copied",
              )
            }
          >
            Copy filtered rows
          </Button>
        )}
      </div>
      <details>
        <summary>Paste a table</summary>
        <div>
          <label className="field-label" htmlFor={`${id}-in`}>
            CSV or cells from a spreadsheet, with headings first
          </label>
          {long.pager}
          <Textarea className="view-area short mono" id={`${id}-in`} {...long.box} wrap="off" />
          <div className="row">
            <Button
              disabled={!source.trim()}
              onClick={() => {
                open(source, "Pasted table");
                setSource("");
                setPage(0);
              }}
            >
              Open
            </Button>
          </div>
        </div>
      </details>
    </div>
  );
}
