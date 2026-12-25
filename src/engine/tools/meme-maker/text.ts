import { ToolError } from "../../core/contract";

export interface TextBox {
  /** Percent of the picture. */
  x: number;
  y: number;
  text: string;
}

/** Free boxes written as "x y words", split by semicolons. */
export function parseBoxes(value: string): TextBox[] {
  const items = value
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length > 20) throw new ToolError("too_large", `${items.length} text boxes are too many.`, { fix: "Use up to 20." });
  return items.map((item) => {
    const match = /^(\d+(?:\.\d+)?)%?[\s,]+(\d+(?:\.\d+)?)%?[\s,]+(.+)$/.exec(item);
    if (!match || Number(match[1]) > 100 || Number(match[2]) > 100)
      throw new ToolError("invalid_input", `“${item.slice(0, 40)}” is not a text box.`, {
        fix: "Write across, down and the words, such as 50 40 HELLO. The numbers are percent from 0 to 100.",
      });
    return { x: Number(match[1]), y: Number(match[2]), text: match[3] };
  });
}

/** Breaks words into lines no wider than `width`. A single long word keeps its own line. */
export function wrapLines(text: string, width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer) > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  if (line) lines.push(line);
  return lines;
}
