export const PASSAGES = [
  "A sharp tool is a safe tool. Take a moment to hone the edge before you start, and the wood will tell you the rest. Short, steady strokes beat one hard push.",
  "Measure twice and cut once. Mark the waste side of every line, keep your pencil sharp, and check that the board is flat before you trust any number you read from it.",
  "The river ran low that summer, so we walked across on the stones. Nobody spoke of the old bridge, although each of us looked up at the two piers that were left.",
  "On 14 March the invoice showed 3 crates, 27 hinges and 108 screws; the total came to 452.60, which was 8% less than the quote sent in February.",
];

/** Curly quotes and dashes that a keyboard does not have are made plain. */
export const typeable = (text: string) =>
  text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 5000);

/** A word is five characters. Speed counts the right ones; accuracy counts every key, also corrected slips. */
export function score(target: string, typed: string, milliseconds: number, keys: number, slips: number) {
  let right = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) right++;
  const minutes = Math.max(milliseconds, 1000) / 60_000;
  return {
    wpm: Math.round(right / 5 / minutes),
    raw: Math.round(typed.length / 5 / minutes),
    accuracy: keys ? Math.floor(((keys - slips) / keys) * 100) : 100,
    errors: typed.length - right,
  };
}

/** How many characters were added, and how many of those were wrong. */
export function added(target: string, before: string, after: string) {
  let same = 0;
  while (same < before.length && before[same] === after[same]) same++;
  let slips = 0;
  for (let i = same; i < after.length; i++) if (after[i] !== target[i]) slips++;
  return { keys: after.length - same, slips };
}
