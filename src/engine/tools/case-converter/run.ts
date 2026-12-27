import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const SMALL = new Set("a an and as at but by for from if in into nor of on or over so the to up via vs with yet".split(" "));
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;

const upperFirst = (word: string) => word.replace(/\p{L}/u, (letter) => letter.toUpperCase());
/** Leaves "PDF", "HTML5", "3D" and "userID" alone, but not in text that is all capitals. */
const SPECIAL = /^\p{Lu}[\p{Lu}\p{N}]{1,3}$|^\p{Lu}+\p{N}+$|^\p{N}+\p{Lu}+$|\p{Ll}\p{Lu}|\p{Lu}{2}\p{Ll}/u;
const lowered = (text: string) => {
  const shouting = !/\p{Ll}/u.test(text);
  return (word: string) => ((shouting ? /^\p{N}+\p{Lu}$/u : SPECIAL).test(word) ? word : word.toLowerCase());
};

/** "iPhone" and "5pm" do not get a capital, not even as the first word. */
const KEEP_FIRST = /^(?:\p{Ll}\p{Lu}|\p{N})/u;

function titleCase(line: string): string {
  const lower = lowered(line);
  const words = [...line.matchAll(WORD)];
  const last = words.at(-1)?.index;
  return line.replace(WORD, (word, at: number) => {
    const plain = lower(word);
    // The first and last word, and one after a colon, always get a capital.
    const opens = at === words[0].index || at === last || /[:.!?]\s*$/.test(line.slice(0, at));
    return !opens && SMALL.has(plain) ? plain : KEEP_FIRST.test(plain) ? plain : upperFirst(plain);
  });
}

function sentenceCase(text: string): string {
  return text
    .replace(WORD, lowered(text))
    .replace(/(^|[.!?]["'”’)]*\s+|\n\s*)(["'“‘(]*\p{L})(?!\p{Lu})/gu, (whole) => whole.toUpperCase())
    .replace(/\bi\b(?!\.)/g, "I");
}

/** Finds the words in ordinary text and in names such as "userID" and "JSON_data". */
const wordsOf = (text: string) =>
  text
    .replace(/['’]/g, "")
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .match(/[\p{L}\p{N}\p{M}]+/gu)
    ?.map((word) => word.toLowerCase()) ?? [];

const CODE: Record<string, (words: string[]) => string> = {
  camel: ([first = "", ...rest]) => first + rest.map(upperFirst).join(""),
  pascal: (words) => words.map(upperFirst).join(""),
  snake: (words) => words.join("_"),
  constant: (words) => words.join("_").toUpperCase(),
  kebab: (words) => words.join("-"),
  train: (words) => words.map(upperFirst).join("-"),
  dot: (words) => words.join("."),
  path: (words) => words.join("/"),
};
const PROSE: Record<string, (text: string) => string> = {
  upper: (text) => text.toUpperCase(),
  lower: (text) => text.toLowerCase(),
  title: (text) => text.split("\n").map(titleCase).join("\n"),
  sentence: sentenceCase,
  capital: (text) => text.replace(WORD, (word) => upperFirst(word.toLowerCase())),
  toggle: (text) => text.replace(/\p{L}/gu, (letter) => (letter === letter.toUpperCase() ? letter.toLowerCase() : letter.toUpperCase())),
};

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const style = String(options.case);
  // Code names are made line by line, and the space in front stays.
  const value = PROSE[style]?.(text) ?? text.replace(/^([^\S\n]*)(.*)$/gm, (_, space: string, line: string) => space + CODE[style](wordsOf(line)));
  return textOutput(value, [count(text.match(WORD)?.length ?? 0, "word")]);
};
