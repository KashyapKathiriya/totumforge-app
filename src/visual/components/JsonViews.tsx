"use client";
import { Input } from "@/visual/components/ui/input";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { plural } from "@/visual/lib/plural";
import { pageOf, viewRows, type Sort } from "@/visual/lib/table";
import { IconButton } from "./controls";

/** Other ways to read JSON output. Purely visual: the engine always returns the same text. */
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Row = Record<string, Json>;

const MAX_CHILDREN = 500;
/** A tree costs several elements for each value, so only shorter output gets one. A table shows one page at a time. */
const MAX_TREE_LENGTH = 200_000;
const MAX_LENGTH = 4_000_000;

const isRow = (value: Json): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const isTable = (value: Json): value is Row[] => Array.isArray(value) && value.length > 0 && value.every(isRow);

export interface JsonForms {
  value: Json;
  tree: boolean;
  table: { name: string; rows: Row[] } | null;
}

/** Null when the output is not JSON, is a single value, or is too long to draw as a tree and holds no table. */
export function readForms(source: string): JsonForms | null {
  if (source.length > MAX_LENGTH) return null;
  const tree = source.length <= MAX_TREE_LENGTH;
  try {
    const value = JSON.parse(source) as Json;
    if (value === null || typeof value !== "object") return null;
    if (isTable(value)) return { value, tree, table: { name: "", rows: value } };
    const list = Array.isArray(value) ? undefined : Object.entries(value).find((entry): entry is [string, Row[]] => isTable(entry[1]));
    return list ? { value, tree, table: { name: list[0], rows: list[1] } } : tree ? { value, tree, table: null } : null;
  } catch {
    return null;
  }
}

function Node({ name, value, depth }: { name: string; value: Json; depth: number }) {
  if (value === null || typeof value !== "object")
    return (
      <p>
        <b>{name}</b> <span className={typeof value === "string" ? "string" : "literal"}>{JSON.stringify(value)}</span>
      </p>
    );
  const children = Object.entries(value);
  return (
    <details open={depth < 2}>
      <summary>
        <b>{name}</b> <span className="caption">{plural(children.length, Array.isArray(value) ? "item" : "key")}</span>
      </summary>
      <div>
        {children.slice(0, MAX_CHILDREN).map(([key, child]) => (
          <Node key={key} name={key} value={child as Json} depth={depth + 1} />
        ))}
        {children.length > MAX_CHILDREN && <p className="caption">{plural(children.length - MAX_CHILDREN, "more item")} not shown</p>}
      </div>
    </details>
  );
}

export const JsonTree = ({ value }: { value: Json }) => (
  <div className="tree">
    <Node name={Array.isArray(value) ? "List" : "Document"} value={value} depth={0} />
  </div>
);

const MAX_COLUMNS = 100;
const show = (value: Json | undefined) => (value === undefined ? "" : typeof value === "object" && value ? JSON.stringify(value) : String(value));

export function JsonTable({ name, rows }: { name: string; rows: Row[] }) {
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);
  const [page, setPage] = useState(0);
  const { columns, hidden, cells } = useMemo(() => {
    const all = new Set<string>();
    for (const row of rows) for (const key of Object.keys(row)) all.add(key);
    const columns = [...all].slice(0, MAX_COLUMNS);
    return { columns, hidden: all.size - columns.length, cells: rows.map((row) => columns.map((column) => show(row[column]))) };
  }, [rows]);
  const found = useMemo(() => viewRows(cells, filter, sort), [cells, filter, sort]);
  const { at, pages, first, shown } = pageOf(found, page);

  // Ascending, then descending, then the order the data came in.
  const order = (column: number) => {
    setSort(sort?.column !== column ? { column, down: false } : sort.down ? null : { column, down: true });
    setPage(0);
  };
  const count = found.length === cells.length ? plural(cells.length, "row") : `${found.length} of ${plural(cells.length, "row")}`;
  return (
    <>
      <div className="table-tools">
        <Input
          type="search"
          aria-label="Filter rows"
          placeholder="Filter rows"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setPage(0);
          }}
        />
        <span className="caption num" role="status">
          {pages > 1 ? `Rows ${first + 1} to ${first + shown.length} of ${found.length}` : count}
          {hidden > 0 && `, ${plural(hidden, "column")} not shown`}
        </span>
        {pages > 1 && (
          <span className="row" role="group" aria-label="Table pages">
            <IconButton icon={ChevronLeft} label="Previous page" disabled={!at} onClick={() => setPage(at - 1)} />
            <IconButton icon={ChevronRight} label="Next page" disabled={at === pages - 1} onClick={() => setPage(at + 1)} />
          </span>
        )}
      </div>
      <table className="flush">
        {name && <caption>{name}</caption>}
        <thead>
          <tr>
            {columns.map((column, i) => {
              const sorted = sort?.column === i ? (sort.down ? "descending" : "ascending") : undefined;
              const Arrow = sort?.down ? ArrowDown : ArrowUp;
              return (
                <th key={column} scope="col" aria-sort={sorted}>
                  <button type="button" className="sort" onClick={() => order(i)}>
                    {column || "(no name)"}
                    {sorted && <Arrow aria-hidden />}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, i) => (
            <tr key={first + i}>
              {row.map((cell, j) => (
                <td key={columns[j]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
