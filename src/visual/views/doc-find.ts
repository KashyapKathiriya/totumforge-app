/** Find and replace over the document editor's text. Positions are the editor's own. */
export interface Match {
  from: number;
  to: number;
}

/**
 * `blocks` are the paragraphs, headings and code blocks, each with the position of its first character.
 * A picture or line break inside one stands as a single character, so that positions stay true.
 */
export function findIn(blocks: { at: number; text: string }[], term: string, matchCase = false): Match[] {
  if (!term) return [];
  const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), matchCase ? "gu" : "giu");
  return blocks.flatMap(({ at, text }) => [...text.matchAll(pattern)].map((found) => ({ from: at + found.index, to: at + found.index + found[0].length })));
}
