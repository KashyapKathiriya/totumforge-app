"use client";
import { plural } from "@/visual/lib/plural";

/** Other ways to read JSON output. Purely visual: the engine always returns the same text. */
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Row = Record<string, Json>;

const MAX_CHILDREN = 500;
const MAX_ROWS = 300;
const MAX_LENGTH = 200_000;

const isRow = (value: Json): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const isTable = (value: Json): value is Row[] => Array.isArray(value) && value.length > 0 && value.every(isRow);

export interface JsonForms {
  value: Json;
  table: { name: string; rows: Row[] } | null;
}

/** Null when the output is not JSON, is a single value, or is too long to draw. */
export function readForms(source: string): JsonForms | null {
  if (source.length > MAX_LENGTH) return null;
  try {
    const value = JSON.parse(source) as Json;
    if (value === null || typeof value !== "object") return null;
    if (isTable(value)) return { value, table: { name: "", rows: value } };
    const list = Array.isArray(value) ? undefined : Object.entries(value).find((entry): entry is [string, Row[]] => isTable(entry[1]));
    return { value, table: list ? { name: list[0], rows: list[1] } : null };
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

export function JsonTable({ name, rows }: { name: string; rows: Row[] }) {
  const columns = [...new Set(rows.slice(0, MAX_ROWS).flatMap(Object.keys))];
  const show = (value: Json | undefined) => (value === undefined ? "" : typeof value === "object" && value ? JSON.stringify(value) : String(value));
  return (
    <table className="flush">
      {name && <caption>{name}</caption>}
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, MAX_ROWS).map((row, i) => (
          <tr key={i}>
            {columns.map((column) => (
              <td key={column}>{show(row[column])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
