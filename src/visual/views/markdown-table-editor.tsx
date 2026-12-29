"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Copy, Download, Plus, X } from "lucide-react";
import { useId, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { useLongText } from "@/visual/components/useLongText";
import { Button, IconButton } from "@/visual/components/controls";
import { copyText, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { MAX_COLUMNS, MAX_ROWS, readTable, splitCells, square, writeTable, type Align, type Table } from "./table-markdown";
import { Select } from "@/visual/components/Select";

const START: Table = {
  rows: [
    ["Item", "Quantity", "Price"],
    ["Bolt", "12", "0.40"],
    ["Washer", "40", "0.05"],
  ],
  align: ["left", "right", "right"],
};
const ALIGNS: [Align, string][] = [
  ["none", "Default"],
  ["left", "Left"],
  ["center", "Center"],
  ["right", "Right"],
];
const isRow = (row: unknown): row is string[] => Array.isArray(row) && row.every((cell) => typeof cell === "string");
const saved = savedStore("totumforge.table", (value): Table => {
  if (!isRecord(value) || !Array.isArray(value.rows) || !value.rows.length || !value.rows.every(isRow)) return START;
  const align = Array.isArray(value.align) ? value.align.map((side) => ALIGNS.find(([a]) => a === side)?.[0] ?? "none") : [];
  return square(value.rows, align);
});

export default function MarkdownTableEditor() {
  const id = useId();
  const table = useStore(saved);
  const { rows, align } = table;
  const grid = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState("");
  const long = useLongText(source, setSource);
  const markdown = writeTable(table);

  /** Changes that remove cells can be undone. */
  const replace = (next: Table, message: string) => {
    saved.set(next);
    toast(message, () => saved.set(table));
  };
  const setCell = (r: number, c: number, value: string) =>
    saved.set({ align, rows: rows.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? value : cell)) : row)) });
  const focus = (r: number, c: number) => grid.current?.querySelector<HTMLInputElement>(`[data-cell="${r}-${c}"]`)?.focus();
  const addRow = () => saved.set(square([...rows, []], align));
  const addColumn = () =>
    saved.set(
      square(
        rows.map((row) => [...row, ""]),
        align,
      ),
    );

  const onPaste = (event: ClipboardEvent, r: number, c: number) => {
    const text = event.clipboardData.getData("text");
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ""))) return;
    event.preventDefault();
    // A whole Markdown table replaces this one.
    if (/^\s*\|/.test(text)) return replace(readTable(text), "Table replaced");
    const pasted = splitCells(text, "\t");
    const next = Array.from({ length: Math.max(rows.length, r + pasted.length) }, (_, i) => [...(rows[i] ?? [])]);
    pasted.forEach((cells, i) => cells.forEach((cell, j) => (next[r + i][c + j] = cell)));
    // Gaps left of the pasted cells in new rows count as empty.
    const filled = square(
      next.map((row) => Array.from(row, (cell) => cell ?? "")),
      align,
    );
    const cut = r + pasted.length > MAX_ROWS || pasted.some((cells) => c + cells.length > MAX_COLUMNS);
    replace(filled, cut ? `Pasted. Only ${MAX_ROWS} rows and ${MAX_COLUMNS} columns fit.` : "Cells pasted");
  };
  const onKeyDown = (event: KeyboardEvent, r: number, c: number) => {
    if (event.key === "ArrowUp" && r) focus(r - 1, c);
    else if (event.key === "ArrowDown" && r < rows.length - 1) focus(r + 1, c);
    else if (event.key === "Enter" && !event.ctrlKey && !event.metaKey) {
      if (r === rows.length - 1 && rows.length < MAX_ROWS) {
        addRow();
        setTimeout(() => focus(r + 1, c));
      } else focus(r + 1, c);
    } else return;
    event.preventDefault();
  };

  const copy = () => copyText(markdown, "Markdown copied");
  const download = () => downloadText(`${markdown}\n`, "table.md");
  useActiveTool({ slug: "markdown-table-editor", copy, download });

  return (
    <div className="view">
      <p className="caption">Paste cells from a spreadsheet into any box. Enter moves down and adds a row at the end.</p>
      <div className="table-scroll" ref={grid}>
        <table className="table-grid" aria-label="Table cells">
          <thead>
            <tr>
              <td />
              {align.map((side, c) => (
                <th key={c} scope="col">
                  <div className="row">
                    <Select
                      className="input"
                      aria-label={`Alignment of column ${c + 1}`}
                      value={side}
                      onChange={(event) => saved.set({ rows, align: align.map((a, i) => (i === c ? (event.target.value as Align) : a)) })}
                    >
                      {ALIGNS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </Select>
                    <IconButton
                      icon={X}
                      label={`Delete column ${c + 1}`}
                      disabled={align.length === 1}
                      onClick={() =>
                        replace(
                          square(
                            rows.map((row) => row.filter((_, i) => i !== c)),
                            align.filter((_, i) => i !== c),
                          ),
                          "Column deleted",
                        )
                      }
                    />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className={r ? undefined : "head"}>
                <th scope="row" className="caption num">
                  {r ? r : "Head"}
                </th>
                {row.map((cell, c) => (
                  <td key={c}>
                    <Input
                      data-cell={`${r}-${c}`}
                      aria-label={r ? `Row ${r}, column ${c + 1}` : `Header, column ${c + 1}`}
                      style={{ textAlign: align[c] === "none" ? undefined : (align[c] as "left" | "center" | "right") }}
                      value={cell}
                      onChange={(event) => setCell(r, c, event.target.value)}
                      onPaste={(event) => onPaste(event, r, c)}
                      onKeyDown={(event) => onKeyDown(event, r, c)}
                    />
                  </td>
                ))}
                <td>
                  {r > 0 && (
                    <IconButton
                      icon={X}
                      label={`Delete row ${r}`}
                      onClick={() =>
                        replace(
                          square(
                            rows.filter((_, i) => i !== r),
                            align,
                          ),
                          "Row deleted",
                        )
                      }
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row wrap">
        <Button icon={Plus} disabled={rows.length >= MAX_ROWS} onClick={addRow}>
          Add row
        </Button>
        <Button icon={Plus} disabled={align.length >= MAX_COLUMNS} onClick={addColumn}>
          Add column
        </Button>
        <Button variant="ghost" onClick={() => replace(square([["", ""], []]), "Table cleared")}>
          Clear
        </Button>
      </div>
      <div className="field">
        <label className="field-label" htmlFor={`${id}-out`}>
          Markdown
        </label>
        <Textarea className="view-area short mono" id={`${id}-out`} readOnly wrap="off" value={markdown} />
        <div className="row wrap">
          <Button variant="default" icon={Copy} onClick={copy}>
            Copy Markdown
          </Button>
          <Button icon={Download} onClick={download}>
            Download
          </Button>
        </div>
      </div>
      <details>
        <summary>Import a Markdown table or CSV</summary>
        <div>
          {long.pager}
          <Textarea className="view-area short mono" aria-label="Table to import" {...long.box} />
          <div className="row">
            <Button
              disabled={!source.trim()}
              onClick={() => {
                replace(readTable(source), "Table imported");
                setSource("");
              }}
            >
              Import
            </Button>
          </div>
        </div>
      </details>
    </div>
  );
}
