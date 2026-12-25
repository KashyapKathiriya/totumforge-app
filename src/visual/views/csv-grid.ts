import Papa from "papaparse";

export const MAX_ROWS = 50_000;
export const MAX_COLUMNS = 100;
export const MAX_TEXT = 5 * 1024 * 1024;
const HISTORY = 100;

export type Kind = "number" | "date" | "boolean" | "text";

export interface Data {
  header: string[];
  rows: string[][];
}
export interface Grid extends Data {
  delimiter: string;
  kinds: Kind[];
  query: string;
  /** The column the filter looks in, or -1 for all of them. */
  column: number;
  /** Positions of the rows that pass the filter. */
  shown: number[];
  sort: { column: number; down: boolean } | null;
  past: Data[];
  future: Data[];
  /** The cell being typed in, so that one edit is one step to undo. */
  editing: string;
}

const NUMBER = /^[+-]?(?:(?:0|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*)(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;
export const toNumber = (cell: string) => {
  const text = cell.trim();
  return NUMBER.test(text) ? Number(text.replace(/,/g, "")) : null;
};
const kindOf = (cell: string): Kind =>
  toNumber(cell) !== null
    ? "number"
    : /^\d{4}-\d\d-\d\d([T ]\d\d:\d\d.*)?$/.test(cell)
      ? "date"
      : /^(true|false|yes|no)$/i.test(cell)
        ? "boolean"
        : "text";

/** The type that nearly every filled cell of each column has. */
export function kindsOf({ header, rows }: Data): Kind[] {
  return header.map((_, column) => {
    const counts: Record<Kind, number> = { number: 0, date: 0, boolean: 0, text: 0 };
    let filled = 0;
    for (const row of rows) {
      const cell = row[column].trim();
      if (!cell) continue;
      filled++;
      counts[kindOf(cell)]++;
    }
    return (["number", "date", "boolean"] as const).find((kind) => filled && counts[kind] >= filled * 0.9) ?? "text";
  });
}
export const fits = (cell: string, kind: Kind) => kind === "text" || !cell.trim() || kindOf(cell.trim()) === kind;

/** Reads CSV, TSV or other delimited text, with the first row as headings. Throws a plain message. */
export function readGrid(text: string, delimiter = ""): Data & { delimiter: string; cut: boolean } {
  if (text.length > MAX_TEXT) throw new Error("This table is over 5 MB, too large to edit here.");
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), {
    delimiter,
    newline: "\n",
    delimitersToGuess: [",", "\t", ";", "|"],
    skipEmptyLines: true,
  });
  if (result.errors.some((error) => error.type === "Quotes")) throw new Error("A quoted value is not closed properly.");
  if (!result.data.length) throw new Error("There is no table there.");
  const widest = result.data.reduce((most, row) => Math.max(most, row.length), 1);
  const width = Math.min(MAX_COLUMNS, widest);
  const [header, ...rows] = result.data.slice(0, MAX_ROWS + 1).map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ""));
  return { header, rows, delimiter: result.meta.delimiter, cut: widest > MAX_COLUMNS || result.data.length > MAX_ROWS + 1 };
}

export const writeGrid = (header: string[], rows: string[][], delimiter: string) =>
  `${Papa.unparse([header, ...rows], { delimiter, newline: "\n" })}\n`;

function filter(rows: string[][], query: string, column: number): number[] {
  const wanted = query.trim().toLowerCase();
  const found: number[] = [];
  rows.forEach((row, i) => {
    if (!wanted || (column < 0 ? row : [row[column]]).some((cell) => cell.toLowerCase().includes(wanted))) found.push(i);
  });
  return found;
}

export function newGrid(data: Data, delimiter: string): Grid {
  const { header, rows } = data;
  return {
    header,
    rows,
    delimiter,
    kinds: kindsOf(data),
    query: "",
    column: -1,
    shown: filter(rows, "", -1),
    sort: null,
    past: [],
    future: [],
    editing: "",
  };
}

const settle = (grid: Grid, data: Data): Grid => {
  const column = grid.column < data.header.length ? grid.column : -1;
  return { ...grid, ...data, column, kinds: kindsOf(data), shown: filter(data.rows, grid.query, column), editing: "" };
};
const snapshot = ({ header, rows }: Data): Data => ({ header, rows });

/** A change that can be undone. */
export const change = (grid: Grid, data: Data): Grid => ({
  ...settle(grid, data),
  past: [...grid.past.slice(1 - HISTORY), snapshot(grid)],
  future: [],
  sort: null,
});

/** Typing in a cell. Row -1 is the heading. The row stays where it is until the cell is left. */
export function type(grid: Grid, row: number, column: number, value: string): Grid {
  const key = `${row}:${column}`;
  const started = grid.editing === key;
  return {
    ...grid,
    header: row < 0 ? grid.header.map((name, i) => (i === column ? value : name)) : grid.header,
    rows: row < 0 ? grid.rows : grid.rows.map((cells, i) => (i === row ? cells.map((cell, j) => (j === column ? value : cell)) : cells)),
    past: started ? grid.past : [...grid.past.slice(1 - HISTORY), snapshot(grid)],
    future: [],
    editing: key,
  };
}
/** Leaving a cell. */
export const leave = (grid: Grid): Grid => (grid.editing ? { ...grid, editing: "", kinds: kindsOf(grid) } : grid);

export function undo(grid: Grid): Grid {
  const last = grid.past.at(-1);
  if (!last) return grid;
  return { ...settle(grid, last), past: grid.past.slice(0, -1), future: [snapshot(grid), ...grid.future], sort: null };
}
export function redo(grid: Grid): Grid {
  const [next, ...rest] = grid.future;
  if (!next) return grid;
  return { ...settle(grid, next), past: [...grid.past, snapshot(grid)], future: rest, sort: null };
}

const collate = new Intl.Collator("en", { numeric: true }).compare;

/** Orders the rows by one column. Blank cells always go last. */
export function sortBy(grid: Grid, column: number): Grid {
  const down = grid.sort?.column === column && !grid.sort.down;
  const numeric = grid.kinds[column] === "number";
  const rows = [...grid.rows].sort((a, b) => {
    const [x, y] = [a[column].trim(), b[column].trim()];
    if (!x || !y) return x ? -1 : y ? 1 : 0;
    let order: number;
    if (numeric) {
      const [m, n] = [toNumber(x), toNumber(y)];
      // Cells that are not numbers go after the numbers.
      if (m === null || n === null) return m !== null ? -1 : n !== null ? 1 : collate(x, y);
      order = m - n;
    } else order = collate(x, y);
    return down ? -order : order;
  });
  return { ...change(grid, { header: grid.header, rows }), sort: { column, down } };
}

export const search = (grid: Grid, query: string, column: number): Grid => ({ ...grid, query, column, shown: filter(grid.rows, query, column) });
