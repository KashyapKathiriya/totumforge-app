/**
 * A browser lays out every line of a text box, and the time grows with the square of the line count:
 * 100,000 lines freeze the page for most of a minute. Text this long is kept out of the box. A box
 * for longer text shows one part of it at a time, and whatever reads the text still gets all of it.
 */
const MOST_LINES = 10_000;
const MOST_CHARACTERS = 1_000_000;
/** Wrapping long text costs far more than letting it run on. */
const MOST_WRAPPED = 100_000;

export function lineCount(text: string): number {
  let lines = 1;
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) lines++;
  return lines;
}

export const tooLongToEdit = (text: string) => text.length > MOST_CHARACTERS || lineCount(text) > MOST_LINES;
export const tooLongToWrap = (text: string) => text.length > MOST_WRAPPED;

export interface Limit {
  lines: number;
  characters: number;
}
/** How much a box takes before the text is shown in parts. */
export const PLAIN: Limit = { lines: MOST_LINES, characters: MOST_CHARACTERS };
/** Prose that wraps reaches the slow part much sooner. */
export const WRAPPED: Limit = { lines: MOST_LINES, characters: MOST_WRAPPED };

export const isOver = (text: string, limit: Limit) => text.length > limit.characters || lineCount(text) > limit.lines;

/** A stretch of whole lines. The line break after it is left out, so editing it cannot join it to the next. */
export interface Part {
  start: number;
  end: number;
}
const PART_LINES = 2000;
const PART_CHARACTERS = 60_000;

/** Where the line holding `at` begins. `lastIndexOf` alone reads a place before the text as its start. */
const lineStart = (text: string, at: number) => (at <= 0 ? 0 : text.lastIndexOf("\n", at - 1) + 1);

/** The part that begins at the line holding `from`. A single very long line is a part of its own. */
export function partFrom(text: string, from: number): Part {
  const start = lineStart(text, Math.min(from, text.length));
  let end = text.indexOf("\n", start);
  for (let lines = 1; end >= 0 && lines < PART_LINES; lines++) {
    const next = text.indexOf("\n", end + 1);
    if ((next < 0 ? text.length : next) - start > PART_CHARACTERS) break;
    end = next;
  }
  return { start, end: end < 0 ? text.length : end };
}

/** The part that ends just before `start`. */
export function partBefore(text: string, start: number): Part {
  const end = start - 1;
  let from = lineStart(text, end);
  for (let lines = 1; from > 0 && lines < PART_LINES; lines++) {
    const previous = lineStart(text, from - 1);
    if (end - previous > PART_CHARACTERS) break;
    from = previous;
  }
  return { start: from, end };
}
