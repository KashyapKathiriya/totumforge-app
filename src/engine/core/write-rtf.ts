/** Blocks as Rich Text, which every word processor opens. */
import type { Block, Span } from "./html-blocks";

const escape = (text: string) =>
  text.replace(/[\\{}]|\n|\t|[^\x20-\x7e]/g, (char) => {
    if (char === "\n") return "\\line ";
    if (char === "\t") return "\\tab ";
    if (char.charCodeAt(0) < 128) return `\\${char}`;
    // RTF counts in signed 16-bit units, so a character outside them goes in as its two halves.
    const code = char.charCodeAt(0);
    return `\\u${code > 32767 ? code - 65536 : code}?`;
  });

const span = ({ text, b, i, strike }: Span) => {
  if (text === "\n") return "\\line ";
  const codes = `${b ? "\\b" : ""}${i ? "\\i" : ""}${strike ? "\\strike" : ""}`;
  return codes ? `{${codes} ${escape(text)}}` : escape(text);
};
const spans = (list: Span[]) => list.map(span).join("");

export function writeRtf(blocks: Block[]): string {
  const body = blocks.map((block) => {
    if (block.type === "heading") return `\\pard\\s${Math.min(3, block.level)}\\sb240\\sa120\\b\\fs${[36, 30, 26][Math.min(3, block.level) - 1]} ${spans(block.spans)}\\b0\\fs22\\par`;
    if (block.type === "paragraph") return `\\pard\\sa160 ${spans(block.spans)}\\par`;
    if (block.type === "item") return `\\pard\\li${(block.depth + 1) * 360}\\fi-270 ${escape(block.marker)}\\tab ${spans(block.spans)}\\par`;
    if (block.type === "code") return `\\pard\\f1\\fs19 ${escape(block.text)}\\f0\\fs22\\par`;
    if (block.type === "page") return "\\page";
    if (block.type === "table") {
      const columns = Math.max(1, ...block.rows.map((row) => row.length));
      const edges = Array.from({ length: columns }, (_, i) => `\\cellx${Math.round((9000 * (i + 1)) / columns)}`).join("");
      return block.rows
        .map((row) => `\\trowd${edges}${Array.from({ length: columns }, (_, i) => `\\pard\\intbl ${spans(row[i] ?? [])}\\cell`).join("")}\\row`)
        .join("\n");
    }
    return "";
  });
  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Calibri;}{\\f1 Courier New;}}{\\stylesheet{\\s1 heading 1;}{\\s2 heading 2;}{\\s3 heading 3;}}\\fs22\n${body.filter(Boolean).join("\n")}\n}\n`;
}
