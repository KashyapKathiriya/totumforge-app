/**
 * A browser lays out every line of a text box, and the time grows with the square of the line count:
 * 100,000 lines freeze the page for most of a minute. Text this long is kept out of the box. The tool
 * still works on all of it.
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

/** What a paste would leave in the box, when that would be too long for it. */
export function bigPaste(box: HTMLTextAreaElement, pasted: string): string | null {
  const next = box.value.slice(0, box.selectionStart) + pasted + box.value.slice(box.selectionEnd);
  return tooLongToEdit(next) ? next : null;
}
