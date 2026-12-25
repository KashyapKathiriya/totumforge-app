/** A run of text with its box. y grows upward. */
export interface Piece {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Widest empty stretch between the pieces along one direction. */
function gap(pieces: Piece[], start: (p: Piece) => number, size: (p: Piece) => number) {
  const spans = pieces.map((p) => [start(p), start(p) + size(p)]).sort((a, b) => a[0] - b[0]);
  let [end, width, at] = [spans[0][1], 0, 0];
  for (const [from, to] of spans) {
    if (from - end > width) [width, at] = [from - end, (from + end) / 2];
    end = Math.max(end, to);
  }
  return { width, at };
}

function lines(pieces: Piece[]): string[] {
  const rows: Piece[][] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - piece.y) <= Math.max(row[0].height, piece.height) * 0.5) row.push(piece);
    else rows.push([piece]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    let text = "";
    let end = row[0].x;
    for (const piece of row) {
      const space = piece.x - end > piece.height * 0.2 && !/\s$/.test(text) && !/^\s/.test(piece.text);
      text += (text && space ? " " : "") + piece.text;
      end = piece.x + piece.width;
    }
    return text.replace(/\s+$/, "");
  });
}

/** Cuts the page into columns and blocks, then reads each from the top. */
export function readingOrder(pieces: Piece[], depth = 0): string[] {
  if (!pieces.length) return [];
  const size = pieces.map((p) => p.height).sort((a, b) => a - b)[pieces.length >> 1] || 1;
  if (depth < 12 && pieces.length > 3) {
    const column = gap(
      pieces,
      (p) => p.x,
      (p) => p.width,
    );
    if (column.width > size * 1.5) {
      const left = pieces.filter((p) => p.x + p.width / 2 < column.at);
      const right = pieces.filter((p) => p.x + p.width / 2 >= column.at);
      // Columns have several lines each. A table with two narrow cells does not count.
      const enough = (side: Piece[]) => new Set(side.map((p) => Math.round(p.y / size))).size >= 3;
      const wide = (side: Piece[]) => Math.max(...side.map((p) => p.x + p.width)) - Math.min(...side.map((p) => p.x)) > size * 10;
      if (enough(left) && enough(right) && wide(left) && wide(right))
        return [...readingOrder(left, depth + 1), "", ...readingOrder(right, depth + 1)];
    }
    const block = gap(
      pieces,
      (p) => p.y,
      (p) => p.height,
    );
    if (block.width > size * 0.8)
      return [
        ...readingOrder(
          pieces.filter((p) => p.y > block.at),
          depth + 1,
        ),
        "",
        ...readingOrder(
          pieces.filter((p) => p.y <= block.at),
          depth + 1,
        ),
      ];
  }
  return lines(pieces);
}
