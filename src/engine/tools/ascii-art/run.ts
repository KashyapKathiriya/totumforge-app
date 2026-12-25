import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { FONT } from "./font";

const FRAMES: Record<string, string> = { plain: "++++-|", single: "┌┐└┘─│", double: "╔╗╚╝═║", round: "╭╮╰╯─│", stars: "******" };

/** Columns a character takes in a terminal: two for East Asian wide characters and emoji, none for marks. */
const charWidth = (char: string) =>
  /^[\p{Mn}\p{Me}\p{Cf}]$/u.test(char)
    ? 0
    : /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}|[\u{20000}-\u{3fffd}]/u.test(
          char,
        )
      ? 2
      : 1;
const width = (line: string) => [...line].reduce((sum, char) => sum + charWidth(char), 0);

/** The 7 rows of one line of banner text, as true and false. */
function bitmap(text: string): boolean[][] {
  const rows = Array.from({ length: 7 }, () => [] as boolean[]);
  [...text].forEach((char, i) => {
    const glyph = FONT[char.toUpperCase()];
    rows.forEach((row, y) => {
      if (i) row.push(false);
      const bits = parseInt(glyph.slice(y * 2, y * 2 + 2), 16);
      for (let x = 4; x >= 0; x--) row.push(Boolean((bits >> x) & 1));
    });
  });
  return rows;
}

function draw(text: string, fill: string): string[] {
  const rows = bitmap(text);
  if (fill === "half") {
    const lines: string[] = [];
    for (let y = 0; y < 7; y += 2)
      lines.push(rows[y].map((top, x) => (top ? (rows[y + 1]?.[x] ? "█" : "▀") : rows[y + 1]?.[x] ? "▄" : " ")).join(""));
    return lines;
  }
  const letters = [...text];
  // Each letter is six columns with its gap.
  return rows.map((row) =>
    row.map((on, x) => (on ? (fill === "letters" ? letters[Math.floor(x / 6)].toUpperCase() : fill === "blocks" ? "█" : "#") : " ")).join(""),
  );
}

/** Wraps a line of text so that each banner line fits. Long words are cut. */
function wrap(line: string, letters: number): string[] {
  const out: string[] = [];
  let current = "";
  for (let word of line.split(/\s+/).filter(Boolean)) {
    if (current && [...current].length + 1 + [...word].length > letters) {
      out.push(current);
      current = "";
    }
    while ([...word].length > letters) {
      out.push([...word].slice(0, letters).join(""));
      word = [...word].slice(letters).join("");
    }
    current = current ? `${current} ${word}` : word;
  }
  if (current) out.push(current);
  return out;
}

function box(lines: string[], frame: string): string[] {
  const [tl, tr, bl, br, across, down] = [...FRAMES[frame]];
  const inner = lines.reduce((most, line) => Math.max(most, width(line)), 0);
  const edge = across.repeat(inner + 2);
  return [tl + edge + tr, ...lines.map((line) => `${down} ${line}${" ".repeat(inner - width(line))} ${down}`), bl + edge + br];
}

function comment(lines: string[], style: string): string[] {
  if (style === "block") return ["/*", ...lines.map((line) => ` * ${line.replaceAll("*/", "* /")}`.trimEnd()), " */"];
  if (style === "html") return ["<!--", ...lines.map((line) => `  ${line.replaceAll("--", "- -")}`.trimEnd()), "-->"];
  const mark = { slash: "//", hash: "#", dash: "--" }[style] ?? "//";
  return lines.map((line) => `${mark} ${line}`.trimEnd());
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "")
    .replace(/\t/g, "  ")
    .replace(/\r\n?/g, "\n")
    .replace(/\n+$/, "");
  if (!text.trim()) throw new ToolError("invalid_input", "There is no text to draw.", { fix: "Type a word or two." });
  if (text.length > 5000) throw new ToolError("too_large", "This is too much text.", { fix: "Use at most 5,000 characters." });

  let lines = text.split("\n");
  if (options.banner) {
    const missing = [...new Set([...text.replace(/\n/g, "")].filter((char) => !/\s/.test(char) && !FONT[char.toUpperCase()]))];
    if (missing.length)
      throw new ToolError("invalid_input", `The banner font has no ${missing.slice(0, 5).join(" ")}.`, {
        fix: "Use letters A to Z, digits and common punctuation, or turn Banner letters off.",
      });
    const letters = Math.max(1, Math.floor((Number(options.width) + 1) / 6));
    lines = lines.flatMap((line) => wrap(line, letters)).flatMap((line, i) => [...(i ? [""] : []), ...draw(line, String(options.fill))]);
    lines = lines.map((line) => line.trimEnd());
  }
  if (options.frame !== "none") lines = box(lines, String(options.frame));
  if (options.comment !== "none") lines = comment(lines, String(options.comment));
  return textOutput(lines.join("\n"), [
    count(lines.length, "line"),
    count(
      lines.reduce((m, l) => Math.max(m, width(l)), 0),
      "column",
    ),
  ]);
};
