import type { RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const COMMON = new Set(
  "a an and are as at be but by can do for from had has have he her his i if in into is it its me my no not of on or our she so that the their them then there they this to up us was we were what when which who will with you your".split(
    " ",
  ),
);
/** A good estimate for English: groups of vowels, without a silent final e. */
function syllables(word: string) {
  const groups = word
    .toLowerCase()
    .replace(/(?<=[^aeiouyl]|[aeiouy]l)e$/, "")
    .match(/[aeiouy]+/g);
  return Math.max(1, groups?.length ?? 0);
}
const ease = (score: number) =>
  score >= 80 ? "very easy" : score >= 60 ? "plain English" : score >= 50 ? "fairly hard" : score >= 30 ? "hard" : "very hard";

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const sentences = text
    .split(/[.!?]+(?=\s|$)|\n\s*\n/)
    .map((s) => s.match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*/gu)?.map((w) => w.toLowerCase()) ?? [])
    .filter((s) => s.length);
  const words = sentences.flat();
  if (!words.length) return recordOutput([], ["Paste some text"]);
  const size = Number(options.length);
  const seen = new Map<string, number>();
  // A phrase does not run across the end of a sentence.
  for (const sentence of sentences)
    for (let i = 0; i + size <= sentence.length; i++) {
      const phrase = sentence.slice(i, i + size);
      if (options.common && phrase.every((word) => COMMON.has(word))) continue;
      const key = phrase.join(" ");
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  const top = [...seen]
    .filter(([, n]) => size === 1 || n > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15);
  const perSentence = words.length / sentences.length;
  const perWord = words.reduce((total, word) => total + syllables(word), 0) / words.length;
  const score = Math.round(206.835 - 1.015 * perSentence - 84.6 * perWord);
  const rows: [string, string][] = [
    ["Reading ease", `${score}, ${ease(score)}`],
    ["Words per sentence", perSentence.toFixed(1)],
    ["Different words", `${new Set(words).size} of ${words.length}`],
    ...top.map(([phrase, n]): [string, string] => [phrase, `${n} × (${((n * size * 100) / words.length).toFixed(1)}%)`]),
  ];
  return recordOutput(rows, [count(sentences.length, "sentence"), "Reading ease is for English"]);
};
