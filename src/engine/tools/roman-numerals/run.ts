import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const ROMAN: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];
const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const SCALES = ["", "thousand", "million", "billion", "trillion"];
const ORDINAL: Record<string, string> = {
  one: "first",
  two: "second",
  three: "third",
  five: "fifth",
  eight: "eighth",
  nine: "ninth",
  twelve: "twelfth",
};

function toRoman(n: number) {
  let text = "";
  for (const [value, letters] of ROMAN) for (; n >= value; n -= value) text += letters;
  return text;
}
function under1000(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${under1000(n % 100)}` : ""}`;
}
function words(n: number) {
  if (n === 0) return "zero";
  const parts: string[] = [];
  for (let scale = 0; n; scale++, n = Math.floor(n / 1000)) if (n % 1000) parts.unshift(`${under1000(n % 1000)} ${SCALES[scale]}`.trim());
  return parts.join(" ");
}
const ordinal = (text: string) => text.replace(/[a-z]+$/, (last) => ORDINAL[last] ?? (last.endsWith("y") ? `${last.slice(0, -1)}ieth` : `${last}th`));

export const run: RunTool = (inputs) => {
  const typed = String(inputs.number ?? "").trim();
  let n: number;
  if (/^[ivxlcdm]+$/i.test(typed)) {
    const roman = typed.toUpperCase();
    n = 0;
    let at = 0;
    for (const [value, letters] of ROMAN) for (; roman.startsWith(letters, at); at += letters.length) n += value;
    // Only the usual way of writing each number is accepted.
    if (toRoman(n) !== roman)
      throw new ToolError("invalid_input", `“${typed}” is not a well-formed Roman numeral.`, { fix: `Did you mean ${toRoman(n)}?` });
  } else {
    const clean = typed.replace(/[,\s_]/g, "");
    if (!/^\d+$/.test(clean) || Number(clean) >= 1e15)
      throw new ToolError("invalid_input", `“${typed.slice(0, 30)}” is not a whole number this tool reads.`, {
        fix: "Type a number such as 2026, or a numeral such as MMXXVI.",
      });
    n = Number(clean);
  }
  const rows: [string, string][] = [["Number", n.toLocaleString("en")]];
  if (n >= 1 && n <= 3999) rows.push(["Roman", toRoman(n)]);
  rows.push(["Words", words(n)], ["Ordinal", ordinal(words(n))]);
  return recordOutput(rows, n > 3999 ? ["Roman numerals stop at 3,999"] : []);
};
