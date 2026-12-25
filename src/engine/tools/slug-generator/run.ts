import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** Letters that are not a plain letter plus an accent. */
const LETTERS: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ð: "d", þ: "th", ł: "l", ı: "i", "&": " and " };

const plain = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .replace(/[ßæœøđðþłı&]/gi, (letter) => {
      const written = LETTERS[letter.toLowerCase()] ?? letter;
      return letter === letter.toLowerCase() ? written : written.charAt(0).toUpperCase() + written.slice(1);
    })
    .normalize("NFC");

export const run: RunTool = (inputs, options) => {
  const separator = String(options.separator);
  const longest = Number(options.length);
  const lines = String(inputs.text ?? "")
    .split("\n")
    .filter((line) => line.trim());
  const slugs = lines.map((line) => {
    const words = plain(line.replace(/['’]/g, "")).match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
    let slug = "";
    // Cuts between words, unless the first word is already too long.
    for (const word of words) {
      const next = slug ? slug + separator + word : word;
      if ([...next].length > longest) {
        slug ||= [...word].slice(0, longest).join("");
        break;
      }
      slug = next;
    }
    return options.lower ? slug.toLowerCase() : slug;
  });
  return textOutput(slugs.join("\n"), [count(slugs.length, "slug")]);
};
