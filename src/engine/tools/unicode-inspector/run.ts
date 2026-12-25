import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const NAMED: Record<number, string> = {
  9: "tab",
  10: "line break",
  13: "carriage return",
  32: "space",
  160: "no-break space",
  173: "soft hyphen",
  8203: "zero width space",
  8204: "zero width non-joiner",
  8205: "zero width joiner",
  8206: "left-to-right mark",
  8207: "right-to-left mark",
  8232: "line separator",
  8238: "right-to-left override",
  8239: "narrow no-break space",
  8288: "word joiner",
  65279: "byte order mark",
  65533: "replacement character",
};
const SCRIPTS = ["Latin", "Cyrillic", "Greek", "Arabic", "Hebrew", "Devanagari", "Han", "Hiragana", "Katakana", "Hangul", "Thai"] as const;
const TESTS = SCRIPTS.map((name) => [name, new RegExp(`\\p{Script=${name}}`, "u")] as const);
const script = (c: string) => TESTS.find(([, test]) => test.test(c))?.[0];

function describe(c: string): string {
  const code = c.codePointAt(0)!;
  if (NAMED[code]) return NAMED[code];
  if (/\p{Cc}/u.test(c)) return "control character";
  if (/\p{Cf}/u.test(c)) return "invisible format character";
  if (/\p{M}/u.test(c)) return "combining mark";
  if (/\p{Zs}/u.test(c)) return "unusual space";
  const kind = /\p{L}/u.test(c) ? "letter" : /\p{N}/u.test(c) ? "digit" : /\p{P}/u.test(c) ? "punctuation" : /\p{S}/u.test(c) ? "symbol" : "other";
  const named = script(c);
  return named ? `${named} ${kind}` : kind;
}
/** Anything beyond printable ASCII, tabs and line breaks. */
const isOdd = (c: string) => !/^[\t\n\r\x20-\x7e]$/.test(c);
const MAX_LISTED = 3000;

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  if (options.show === "nfc" || options.show === "nfkc") {
    const value = text.normalize(options.show === "nfc" ? "NFC" : "NFKC");
    return { ...textOutput(value, [value === text ? "Already in this form" : "Changed"]), wrap: true };
  }
  const all = [...text];
  const odd = all.filter(isOdd).length;
  const listed = (options.show === "odd" ? all.filter(isOdd) : all).slice(0, MAX_LISTED);
  const lines = listed.map((c) => {
    const code = `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
    const shown = /[\p{C}\p{Z}]/u.test(c) ? " " : /\p{M}/u.test(c) ? `◌${c}` : c;
    return `${code.padEnd(8)}  ${shown}\t${describe(c)}`;
  });
  const facts = [count(all.length, "character"), `${odd} unusual`];
  // Words that mix alphabets are a common way to fake a name.
  const mixed = (text.match(/[\p{L}\p{M}]+/gu) ?? []).some(
    (word) => new Set([...word].map(script).filter((s) => s === "Latin" || s === "Cyrillic" || s === "Greek")).size > 1,
  );
  if (mixed) facts.push("A word mixes alphabets");
  return textOutput(lines.join("\n"), facts);
};
