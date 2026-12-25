/** The text of a PDF page as lines, in the order they stand on the page. */
export interface TextRun {
  str: string;
  transform: number[];
  width: number;
}
export interface Line {
  text: string;
  /** Height of the tallest letters, in points. */
  size: number;
  y: number;
}

export function linesOf(items: unknown[]): Line[] {
  const rows: { y: number; size: number; runs: TextRun[] }[] = [];
  for (const item of items as TextRun[]) {
    if (!item.str?.trim()) continue;
    const [, , c, d, , y] = item.transform;
    const size = Math.hypot(c, d);
    // Runs mostly arrive line by line, so only the latest rows need a look.
    const row = rows.slice(-8).find((r) => Math.abs(r.y - y) <= Math.max(2, size * 0.35));
    if (row) {
      row.runs.push(item);
      row.size = Math.max(row.size, size);
    } else rows.push({ y, size, runs: [item] });
  }
  return rows.map(({ y, size, runs }) => {
    runs.sort((a, b) => a.transform[4] - b.transform[4]);
    let text = "";
    let end = 0;
    for (const run of runs) {
      // A gap between runs is a space, even when no space is stored.
      if (text && run.transform[4] - end > size * 0.2 && !/\s$/.test(text)) text += " ";
      text += run.str;
      end = run.transform[4] + run.width;
    }
    return { text: text.replace(/\s+/g, " ").trim(), size: Math.round(size * 2) / 2, y };
  });
}
