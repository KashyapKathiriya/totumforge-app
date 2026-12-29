/** Works out paragraphs, headings, lists, columns and tables from where the text of a page stands. */
import type { Block, Span } from "./html-blocks";
import type { PageContent, Run } from "./pdf-content";

/** Text on one line with no wide gap in it. */
export interface Piece {
  x: number;
  end: number;
  spans: Span[];
  text: string;
  size: number;
  bold: boolean;
}
export interface Row {
  y: number;
  size: number;
  pieces: Piece[];
}

export function rowsOf(runs: Run[]): Row[] {
  const rows: { y: number; size: number; runs: Run[] }[] = [];
  for (const run of [...runs].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.slice(-4).find((r) => Math.abs(r.y - run.y) <= Math.max(2, run.size * 0.4));
    if (row) {
      row.runs.push(run);
      row.size = Math.max(row.size, run.size);
    } else rows.push({ y: run.y, size: run.size, runs: [run] });
  }
  return rows.map(({ y, size, runs }) => {
    const pieces: Piece[] = [];
    for (const run of runs.sort((a, b) => a.x - b.x)) {
      const last = pieces.at(-1);
      const style = { b: run.bold || undefined, i: run.italic || undefined };
      if (last && run.x - last.end <= size * 1.1) {
        const space = run.x - last.end > size * 0.15 && !/\s$/.test(last.text) && !/^\s/.test(run.text) ? " " : "";
        const span = last.spans.at(-1)!;
        if (span.b === style.b && span.i === style.i) span.text += space + run.text;
        else {
          span.text += space;
          last.spans.push({ ...style, text: run.text });
        }
        last.text += space + run.text;
        last.end = Math.max(last.end, run.x + run.width);
        last.bold &&= run.bold;
      } else
        pieces.push({ x: run.x, end: run.x + run.width, text: run.text, spans: [{ ...style, text: run.text }], size: run.size, bold: run.bold });
    }
    return { y, size: Math.round(size * 2) / 2, pieces };
  });
}

/** The rows from the top of the page down, taken apart at "at": where no line crosses it, the left side comes before the right. */
function splitAt(rows: Row[], at: number) {
  const long = (side: Piece[]) => side.reduce((sum, p) => sum + p.text.length, 0) / side.length;
  const out: Row[] = [];
  let band: Row[] = [];
  let moved = 0;
  const flush = () => {
    const pieces = band.flatMap((row) => row.pieces);
    const left = pieces.filter((p) => p.end <= at);
    const right = pieces.filter((p) => p.x >= at);
    // Short entries side by side are a table, not columns.
    if (left.length < 5 || right.length < 5 || long(left) < 24 || long(right) < 24) out.push(...band);
    else {
      moved += right.length;
      for (const side of [(p: Piece) => p.end <= at, (p: Piece) => p.x >= at])
        for (const row of band) {
          const kept = row.pieces.filter(side);
          if (kept.length) out.push({ ...row, pieces: kept });
        }
    }
    band = [];
  };
  for (const row of rows) {
    if (row.pieces.some((p) => p.x < at && p.end > at)) {
      flush();
      out.push(row);
    } else {
      // A wide gap down the page separates one layout from the next.
      if (band.length && row.y - band.at(-1)!.y > row.size * 2.2) flush();
      band.push(row);
    }
  }
  flush();
  return { out, moved };
}

/** Puts two columns of running text one after the other. Lines across both, such as titles, stay where they are. */
export function uncolumn(rows: Row[], width: number): Row[] {
  let best = { out: rows, moved: 0 };
  for (let at = width * 0.4; at <= width * 0.6; at += 4) {
    const found = splitAt(rows, at);
    if (found.moved > best.moved) best = found;
  }
  return best.out;
}

/** The left and right edge of each column that a group of rows falls into. */
export function columnsOf(rows: Row[]): [number, number][] {
  const columns: [number, number][] = [];
  for (const piece of rows.flatMap((row) => row.pieces).sort((a, b) => a.x - b.x)) {
    const last = columns.at(-1);
    if (last && piece.x <= last[1] + 1) last[1] = Math.max(last[1], piece.end);
    else columns.push([piece.x, piece.end]);
  }
  return columns;
}

export const cellsOf = (row: Row, columns: [number, number][]): Span[][] =>
  columns.map(([from, to]) =>
    row.pieces
      .filter((p) => p.x >= from - 1 && p.x <= to)
      .flatMap((p, i) => (i ? [{ text: " " }, ...p.spans] : p.spans)),
  );

/** Runs of rows that line up in two or more columns. */
export function tablesOf(rows: Row[]): { from: number; to: number; columns: [number, number][] }[] {
  const tables = [];
  for (let from = 0; from < rows.length; from++) {
    if (rows[from].pieces.length < 2) continue;
    let to = from + 1;
    while (
      to < rows.length &&
      rows[to].pieces.length >= 2 &&
      rows[to].y > rows[to - 1].y &&
      rows[to].y - rows[to - 1].y < rows[to].size * 4 &&
      columnsOf(rows.slice(from, to + 1)).length >= 2
    )
      to++;
    if (to - from >= 2) {
      const columns = columnsOf(rows.slice(from, to));
      if (columns.length >= 2) tables.push({ from, to, columns });
      from = to - 1;
    }
  }
  return tables;
}

/** The letter size most of the text is set in. */
export function bodySize(pages: Row[][]) {
  const letters = new Map<number, number>();
  for (const row of pages.flat()) for (const piece of row.pieces) letters.set(row.size, (letters.get(row.size) ?? 0) + piece.text.length);
  return [...letters].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

const BULLET = /^\s*([•◦▪‣●○■*–-]|\d{1,3}[.)])\s+/;

function cut(spans: Span[], length: number): Span[] {
  const out: Span[] = [];
  for (const span of spans) {
    if (length >= span.text.length) length -= span.text.length;
    else {
      out.push({ ...span, text: span.text.slice(length) });
      length = 0;
    }
  }
  return out;
}

/** Adds a line to a paragraph, putting a word broken at the end of a line together again. */
function join(spans: Span[], more: Span[]) {
  const last = spans.at(-1)!;
  const broken = /[a-z]-$/.test(last.text) && /^[a-z]/.test(more[0]?.text ?? "");
  if (broken) last.text = last.text.slice(0, -1);
  more.forEach((span, i) => {
    const text = i === 0 && !broken ? ` ${span.text}` : span.text;
    const end = spans.at(-1)!;
    if (end.b === span.b && end.i === span.i) end.text += text;
    else spans.push({ ...span, text });
  });
}

/** Blocks of one page, with its pictures placed by their height on the page. */
export function pageBlocks(page: PageContent, rows: Row[], body: number): Block[] {
  const found: { y: number; block: Block }[] = [];
  const tables = tablesOf(rows);
  const edges = rows.flatMap((row) => row.pieces);
  const left = Math.min(...edges.map((p) => p.x));
  const right = Math.max(...edges.map((p) => p.end));
  let last: { row: Row; spans: Span[] } | null = null;
  for (let i = 0; i < rows.length; i++) {
    const table = tables.find((t) => t.from === i);
    if (table) {
      const cells = rows.slice(table.from, table.to).map((row) => cellsOf(row, table.columns));
      const header = rows[i].pieces.every((p) => p.bold);
      found.push({ y: rows[i].y, block: { type: "table", rows: cells, header } });
      i = table.to - 1;
      last = null;
      continue;
    }
    const row = rows[i];
    const spans = row.pieces.flatMap((p, n) => (n ? [{ text: " " }, ...p.spans] : p.spans.map((span) => ({ ...span }))));
    const text = spans.map((span) => span.text).join("");
    const bullet = BULLET.exec(text);
    const gap = last ? row.y - last.row.y : 0;
    const [from, to] = [row.pieces[0].x, row.pieces.at(-1)!.end];
    const centred = from - left > 24 && Math.abs((from + to) / 2 - (left + right) / 2) < 8;
    const short = text.length < 90 && !/[.,;:]$/.test(text);
    const level = row.size >= body * 1.7 ? 1 : row.size >= body * 1.2 ? 2 : short && row.pieces.every((p) => p.bold) && !bullet ? 3 : 0;
    // A line that stopped although the next word would still have fitted was the end of its paragraph.
    let ended = false;
    if (last) {
      const before = last.row.pieces.at(-1)!;
      const start = last.row.pieces[0].x;
      // The lines around it say how wide its column is.
      const near = rows.slice(Math.max(0, i - 4), i + 5).flatMap((other) => other.pieces);
      const edge = Math.max(before.end, ...near.filter((p) => p.x < before.end && p.end > start && Math.abs(p.x - start) < 40).map((p) => p.end));
      const word = text.trimStart().split(" ")[0].length + 1;
      ended = before.end + (word * (to - from)) / Math.max(1, text.length) < edge - row.size;
    }
    if (last && !ended && !bullet && !level && row.size === last.row.size && gap > 0 && gap <= row.size * 1.7) {
      join(last.spans, spans);
      last.row = row;
      continue;
    }
    let block: Block;
    let kept = spans;
    const align = centred ? ("center" as const) : undefined;
    if (level) {
      kept = spans.map(({ text, i }) => ({ text, i }) as Span);
      block = { type: "heading", level, spans: kept, align };
    } else if (bullet) {
      kept = cut(spans, bullet[0].length);
      const marker = /\d/.test(bullet[1]) ? `${parseInt(bullet[1], 10)}.` : "•";
      block = { type: "item", spans: kept, depth: Math.min(3, Math.max(0, Math.round((from - left) / 28))), marker, quote: 0 };
    } else block = { type: "paragraph", spans: kept, quote: 0, align };
    found.push({ y: row.y, block });
    last = level || !kept.length ? null : { row, spans: kept };
  }
  for (const picture of page.pictures) {
    const block: Block = { type: "image", src: picture.src, alt: "", width: picture.width, height: picture.height };
    // Before the first text that starts lower than the picture does.
    const at = found.findIndex((one) => one.y > picture.y);
    found.splice(at < 0 ? found.length : at, 0, { y: picture.y, block });
  }
  return found.map((one) => one.block);
}

/** A whole document as blocks. */
export function structure(pages: PageContent[], breaks: boolean): Block[] {
  const rows = pages.map((page) => uncolumn(rowsOf(page.runs), page.width));
  const body = bodySize(rows);
  const blocks: Block[] = [];
  pages.forEach((page, i) => {
    const found = pageBlocks(page, rows[i], body);
    if (breaks && blocks.length && found.length) blocks.push({ type: "page" });
    blocks.push(...found);
  });
  return blocks;
}
