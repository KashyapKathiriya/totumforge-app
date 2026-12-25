export type Align = "none" | "left" | "center" | "right";
export interface Table {
  /** The first row is the header. Every row has one cell for each column. */
  rows: string[][];
  align: Align[];
}

export const MAX_ROWS = 200;
export const MAX_COLUMNS = 30;

/** Makes every row the same length and keeps within the limits. */
export function square(rows: string[][], align: Align[] = []): Table {
  const kept = rows.slice(0, MAX_ROWS);
  const width = Math.min(MAX_COLUMNS, Math.max(1, ...kept.map((row) => row.length)));
  const fill = <T>(list: T[], empty: T) => Array.from({ length: width }, (_, i) => list[i] ?? empty);
  return { rows: (kept.length ? kept : [[]]).map((row) => fill(row, "")), align: fill<Align>(align, "none") };
}

/** Cells as spreadsheets and CSV files write them, with quotes around cells that hold the separator. */
export function splitCells(text: string, separator: "\t" | ","): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const source = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') {
        cell += c;
        i++;
      } else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator || c === "\n") {
      rows.at(-1)!.push(cell);
      cell = "";
      if (c === "\n") rows.push([]);
    } else cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows;
}

const RULE = /^:?-+:?$/;
const pipeCells = (line: string) =>
  line
    .trim()
    .replace(/^\||(?<!\\)\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) =>
      cell
        .trim()
        .replace(/\\\|/g, "|")
        .replace(/<br\s*\/?>/gi, "\n"),
    );

/** Reads a Markdown table, cells copied from a spreadsheet, or CSV. */
export function readTable(text: string): Table {
  const lines = text.trim().split(/\r?\n/);
  if (lines[1]?.includes("-") && pipeCells(lines[1]).every((cell) => RULE.test(cell))) {
    const align = pipeCells(lines[1]).map<Align>((cell) =>
      cell.startsWith(":") ? (cell.endsWith(":") ? "center" : "left") : cell.endsWith(":") ? "right" : "none",
    );
    return square([pipeCells(lines[0]), ...lines.slice(2).map(pipeCells)], align);
  }
  return square(splitCells(text, text.includes("\t") ? "\t" : ","));
}

export function writeTable({ rows, align }: Table): string {
  const cells = rows.map((row) => row.map((cell) => cell.replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>")));
  const widths = align.map((_, column) => Math.max(3, ...cells.map((row) => [...row[column]].length)));
  const pad = (cell: string, column: number) => {
    const space = widths[column] - [...cell].length;
    if (align[column] === "right") return " ".repeat(space) + cell;
    const left = align[column] === "center" ? Math.floor(space / 2) : 0;
    return " ".repeat(left) + cell + " ".repeat(space - left);
  };
  const line = (row: string[]) => `| ${row.join(" | ")} |`;
  const rule = align.map((side, i) => {
    const dashes = "-".repeat(widths[i] - (side === "center" ? 2 : side === "none" ? 0 : 1));
    return `${side === "left" || side === "center" ? ":" : ""}${dashes}${side === "right" || side === "center" ? ":" : ""}`;
  });
  return [line(cells[0].map(pad)), line(rule), ...cells.slice(1).map((row) => line(row.map(pad)))].join("\n");
}
