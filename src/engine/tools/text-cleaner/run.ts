import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

// The zero-width joiner (U+200D) stays when it holds an emoji or a word in Indic or Arabic script together.
const HIDDEN =
  /[\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|(?<![\p{L}\p{M}\p{Extended_Pictographic}\uFE0F\u{1F3FB}-\u{1F3FF}])[\u200C\u200D]/gu;

export const run: RunTool = ({ text: input }, options) => {
  const source = String(input).replace(/\r\n?/g, "\n");
  let text = source;
  if (options.hidden) text = text.replace(HIDDEN, "");
  if (options.quotes) text = text.replace(/[“”„‟]/g, '"').replace(/[‘’‚‛]/g, "'");
  if (options.collapse) text = text.replace(/[^\S\n]+/g, " ");

  let lines = text.split("\n");
  if (options.trim) lines = lines.map((line) => line.trim());
  if (options.unique) {
    const seen = new Set<string>();
    lines = lines.filter((line) => !line.trim() || (!seen.has(line) && seen.add(line)));
  }
  if (options.blank === "none") lines = lines.filter((line) => line.trim());
  if (options.blank === "one") {
    lines = lines.filter((line, i) => line.trim() || (i > 0 && lines[i - 1].trim()));
    if (lines.length > 1 && !lines[lines.length - 1].trim()) lines.pop();
  }

  const output = lines.join("\n");
  const change = source.length - output.length;
  return textOutput(output, [
    count(lines.length, "line"),
    change ? `${count(Math.abs(change), "character")} ${change > 0 ? "removed" : "added"}` : "Same length",
  ]);
};
