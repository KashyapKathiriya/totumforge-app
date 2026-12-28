import type { Line } from "../../core/pdf-lines";
import type { Paragraph } from "./docx-write";

/** The letter size most of the text is set in. */
export function bodySize(pages: Line[][]) {
  const letters = new Map<number, number>();
  for (const line of pages.flat()) letters.set(line.size, (letters.get(line.size) ?? 0) + line.text.length);
  return [...letters].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

/** Joins the lines of a page into paragraphs. Larger letters make a heading, a wider gap a new paragraph. */
export function paragraphsOf(lines: Line[], body: number): Paragraph[] {
  const found: Paragraph[] = [];
  let last: Line | null = null;
  for (const line of lines) {
    if (!line.text) continue;
    const level = line.size >= body * 1.5 ? 1 : line.size >= body * 1.2 ? 2 : 0;
    const gap = last ? last.y - line.y : 0;
    const paragraph = found.at(-1);
    const bullet = /^([•◦▪‣*-]|\d{1,3}[.)])\s/.test(line.text);
    if (paragraph && last && !bullet && line.size === last.size && gap > 0 && gap <= line.size * 1.6) {
      // A word broken at the end of a line is put together again.
      paragraph.text = /[a-z]-$/.test(paragraph.text) && /^[a-z]/.test(line.text) ? paragraph.text.slice(0, -1) + line.text : `${paragraph.text} ${line.text}`;
    } else found.push({ text: line.text, level });
    last = line;
  }
  return found;
}
