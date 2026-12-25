import { ToolError } from "../../core/contract";

export const SETS: Record<string, string> = {
  standard: " .:-=+*#%@",
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
};

export interface Cell {
  char: string;
  r: number;
  g: number;
  b: number;
}

/** Characters are about twice as tall as wide, so there are half as many rows. */
export const gridSize = (width: number, height: number, columns: number) => ({
  columns,
  rows: Math.max(1, Math.round((columns * height) / width / 2)),
});

export function charactersFor(set: string, custom: string): string[] {
  const chars = [...(set === "custom" ? custom : SETS[set])];
  if (chars.length < 2)
    throw new ToolError("invalid_input", "A character set needs at least two characters.", { fix: "Type them from light to heavy." });
  return chars;
}

/** `data` has one pixel for each character. With `invert`, bright pixels get light characters. */
export function toCells(data: ArrayLike<number>, columns: number, rows: number, chars: string[], invert: boolean): Cell[][] {
  return Array.from({ length: rows }, (_, y) =>
    Array.from({ length: columns }, (_, x) => {
      const i = (y * columns + x) * 4;
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3] / 255];
      const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      // See-through pixels are left empty.
      const ink = a * (invert ? 1 - light : light);
      return { char: chars[Math.min(chars.length - 1, Math.floor(ink * chars.length))], r, g, b };
    }),
  );
}

export const plainText = (cells: Cell[][]) =>
  cells
    .map((row) =>
      row
        .map((c) => c.char)
        .join("")
        .trimEnd(),
    )
    .join("\n");

/** Runs of one color share a code. */
export function ansiText(cells: Cell[][]): string {
  return cells
    .map((row) => {
      let last = "";
      const line = row.map((c) => {
        const color = `${c.r};${c.g};${c.b}`;
        const code = color === last ? "" : `\x1b[38;2;${color}m`;
        last = color;
        return code + c.char;
      });
      return `${line.join("")}\x1b[0m`;
    })
    .join("\n");
}

export function htmlPage(cells: Cell[][], background: string): string {
  const escape = (c: string) => (c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c);
  const body = cells
    .map((row) => {
      let html = "";
      let open = "";
      for (const c of row) {
        // Nearby shades are merged, which keeps the page small.
        const color = `#${[c.r, c.g, c.b]
          .map((v) =>
            Math.min(255, Math.round(v / 8) * 8)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")}`;
        if (color !== open) {
          html += `${open ? "</span>" : ""}<span style="color:${color}">`;
          open = color;
        }
        html += escape(c.char);
      }
      return `${html}</span>`;
    })
    .join("\n");
  return `<!doctype html>\n<meta charset="utf-8">\n<title>ASCII picture</title>\n<body style="margin:16px;background:${background}">\n<pre style="font:10px/1.2 monospace">\n${body}\n</pre>\n`;
}
