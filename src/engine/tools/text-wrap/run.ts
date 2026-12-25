import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** Breaks at spaces. A word longer than the line stays whole. */
function wrapLine(line: string, width: number) {
  const indent = /^\s*/.exec(line)![0];
  const lines: string[] = [];
  let current = "";
  for (const word of line.slice(indent.length).split(/\s+/).filter(Boolean)) {
    if (current && [...indent, ...current, " ", ...word].length > width) {
      lines.push(indent + current);
      current = word;
    } else current += current ? ` ${word}` : word;
  }
  lines.push(current ? indent + current : "");
  return lines.join("\n");
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "").replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  const size = Number(options.size);
  const spaces = " ".repeat(size);
  let value: string;
  switch (options.action) {
    case "wrap":
      value = lines.map((line) => wrapLine(line, Number(options.width))).join("\n");
      break;
    case "unwrap":
      // A blank line ends a paragraph.
      value = text
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.trim().replace(/[^\S\n]*\n\s*/g, " "))
        .join("\n\n");
      break;
    case "indent":
      value = lines.map((line) => (line ? spaces + line : line)).join("\n");
      break;
    case "outdent": {
      const common = lines.filter((line) => line.trim()).reduce((least, line) => Math.min(least, /^\s*/.exec(line)![0].length), Infinity);
      value = lines.map((line) => line.slice(Number.isFinite(common) ? common : 0)).join("\n");
      break;
    }
    case "spaces":
      value = text.replaceAll("\t", spaces);
      break;
    default:
      value = lines
        .map((line) => line.replace(/^ +/, (lead) => "\t".repeat(Math.floor(lead.length / size)) + " ".repeat(lead.length % size)))
        .join("\n");
  }
  return textOutput(value, [count(value ? value.split("\n").length : 0, "line")]);
};
