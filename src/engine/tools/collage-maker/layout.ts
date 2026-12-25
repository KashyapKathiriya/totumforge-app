export interface Cell {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Shares a length among parts with gaps between, on whole pixels. */
const split = (start: number, length: number, parts: number, gap: number) =>
  Array.from({ length: parts }, (_, i) => {
    const size = (length - gap * (parts - 1)) / parts;
    const from = Math.round(start + i * (size + gap));
    return { from, size: Math.round(start + i * (size + gap) + size) - from };
  });

/** Where each picture goes. A grid's last row stretches to fill the width. */
export function collageCells(count: number, layout: string, columns: number, width: number, height: number, gap: number, margin: number): Cell[] {
  const area = { x: margin, y: margin, width: width - margin * 2, height: height - margin * 2 };
  const grid = (n: number, across: number, box: Cell): Cell[] => {
    const rows = Math.ceil(n / across);
    return split(box.y, box.height, rows, gap).flatMap((row, r) => {
      const here = r === rows - 1 ? n - across * (rows - 1) : across;
      return split(box.x, box.width, here, gap).map((column) => ({ x: column.from, y: row.from, width: column.size, height: row.size }));
    });
  };
  if (layout === "row") return grid(count, count, area);
  if (layout === "column") return grid(count, 1, area);
  if (layout === "feature" && count > 1) {
    // One large picture, with the others beside it or under it.
    const wide = width >= height;
    const main = Math.round(((wide ? area.width : area.height) - gap) * (2 / 3));
    const first: Cell = wide ? { ...area, width: main } : { ...area, height: main };
    const rest: Cell = wide
      ? { ...area, x: area.x + main + gap, width: area.width - main - gap }
      : { ...area, y: area.y + main + gap, height: area.height - main - gap };
    return [first, ...grid(count - 1, wide ? 1 : count - 1, rest)];
  }
  return grid(count, Math.min(count, columns || Math.ceil(Math.sqrt(count))), area);
}
