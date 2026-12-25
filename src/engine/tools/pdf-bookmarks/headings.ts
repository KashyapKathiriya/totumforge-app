import type { Line } from "../../core/pdf-lines";
import type { Bookmark } from "./outline";

/**
 * Guesses headings from letter size. The size that holds the most letters is the body text,
 * and the three largest sizes above it become three levels.
 */
export function findHeadings(pages: Line[][]): Bookmark[] {
  const letters = new Map<number, number>();
  for (const page of pages) for (const line of page) letters.set(line.size, (letters.get(line.size) ?? 0) + line.text.length);
  const body = [...letters].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const isHeading = (line: Line) => line.size >= body * 1.15 && line.text.length <= 120 && /\p{L}/u.test(line.text);
  const sizes = [
    ...new Set(
      pages
        .flat()
        .filter(isHeading)
        .map((line) => line.size),
    ),
  ]
    .sort((a, b) => b - a)
    .slice(0, 3);
  const found: Bookmark[] = [];
  pages.forEach((page, p) => {
    let last: Line | undefined;
    for (const line of page) {
      if (!isHeading(line) || !sizes.includes(line.size)) {
        last = undefined;
        continue;
      }
      // A heading that wraps onto a second line is one heading.
      if (last && last.size === line.size && last.y - line.y < line.size * 1.6 && last.y > line.y) found[found.length - 1].title += ` ${line.text}`;
      else found.push({ title: line.text, page: p + 1, depth: sizes.indexOf(line.size) });
      last = line;
    }
  });
  // No level may jump past the one above it.
  let above = -1;
  for (const mark of found) above = mark.depth = Math.min(mark.depth, above + 1);
  return found;
}
