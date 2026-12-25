import { ToolError, type FileOutput, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { escapeXml, svgOutput } from "../../core/svg-doc";
import { guessLanguage, highlight, type Kind, type Token } from "./highlight";

const THEMES: Record<string, Record<Kind | "card" | "muted", string>> = {
  dark: {
    card: "#16181d",
    muted: "#697083",
    plain: "#e6e9ef",
    comment: "#8b93a7",
    string: "#98d982",
    number: "#f5b76e",
    keyword: "#c59bff",
    call: "#72b7ff",
  },
  light: {
    card: "#ffffff",
    muted: "#9aa3b2",
    plain: "#1f2430",
    comment: "#687083",
    string: "#17714a",
    number: "#a84300",
    keyword: "#7b30c9",
    call: "#1650ea",
  },
  forest: {
    card: "#0f201e",
    muted: "#5d7a74",
    plain: "#eef6f3",
    comment: "#8aa39d",
    string: "#bfec45",
    number: "#ffdc4d",
    keyword: "#4fdcae",
    call: "#62cbff",
  },
  paper: {
    card: "#fbf6ec",
    muted: "#a89d88",
    plain: "#241f17",
    comment: "#776d5a",
    string: "#2f6b30",
    number: "#9a4a00",
    keyword: "#a1303f",
    call: "#205a8c",
  },
};
const BACKGROUNDS: Record<string, string[]> = {
  sea: ["#0a9f86", "#1a55ee"],
  sunset: ["#ff7a4a", "#f5b400"],
  dusk: ["#4b2bbd", "#f2401f"],
  slate: ["#64748b", "#334155"],
};

const CHAR = 8.4;
const LINE = 21;
const SIZE = 14;
const FONT = "ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace";

const columnsOf = (text: string) =>
  [...text].reduce(
    (sum, c) =>
      sum +
      (/^[\p{Mn}\p{Me}\p{Cf}]$/u.test(c)
        ? 0
        : /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}/u.test(c)
          ? 2
          : 1),
    0,
  );

export const run: RunTool = async (inputs, options) => {
  let code = String(inputs.code ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b-\x1f\ufffe\uffff]/g, "");
  code = code
    .replace(/\t/g, " ".repeat(Number(options.tab)))
    .replace(/^(?:[ ]*\n)+/, "")
    .trimEnd();
  if (!code) throw new ToolError("invalid_input", "There is no code to draw.", { fix: "Paste a few lines of code." });
  if (code.length > 40_000 || code.split("\n").length > 500)
    throw new ToolError("too_large", "This is too much code for one picture.", { fix: "Use at most 500 lines and 40,000 characters." });

  const language = options.language === "auto" ? guessLanguage(code) : String(options.language);
  const lines: Token[][] = highlight(code, language);
  const theme = THEMES[String(options.theme)];
  const columns = Math.max(...lines.map((line) => columnsOf(line.map((t) => t.text).join(""))));
  if (columns > 400)
    throw new ToolError("too_large", `The longest line is ${columns} characters wide.`, { fix: "Wrap lines longer than 400 characters." });

  const title = String(options.title).slice(0, 80);
  const framed = Boolean(options.frame);
  const gutter = options.numbers ? (String(lines.length).length + 2) * CHAR : 0;
  const pad = Number(options.padding);
  const top = framed ? 44 : 18;
  const cardWidth = Math.ceil(Math.max(framed ? 260 : 120, gutter + columns * CHAR + 40, columnsOf(title) * CHAR + 140));
  const cardHeight = top + lines.length * LINE + 16;
  const width = cardWidth + pad * 2;
  const height = cardHeight + pad * 2;
  const colors = BACKGROUNDS[String(options.background)];
  const left = pad + 20;
  const baseline = (i: number) => pad + top + i * LINE + 15;
  const facts = [`${width} by ${height}`, count(lines.length, "line"), language];

  if (options.format === "svg") {
    const parts: string[] = [];
    if (colors) {
      parts.push(
        `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient>`,
      );
      parts.push(`<rect width="${width}" height="${height}" fill="url(#bg)"/>`);
    }
    parts.push(`<rect x="${pad}" y="${pad}" width="${cardWidth}" height="${cardHeight}" rx="10" fill="${theme.card}"/>`);
    if (framed)
      ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => parts.push(`<circle cx="${pad + 20 + i * 20}" cy="${pad + 20}" r="6" fill="${c}"/>`));
    parts.push(`<g font-family="${FONT}" font-size="${SIZE}">`);
    if (framed && title)
      parts.push(`<text x="${pad + cardWidth / 2}" y="${pad + 25}" text-anchor="middle" fill="${theme.muted}">${escapeXml(title)}</text>`);
    lines.forEach((line, i) => {
      if (options.numbers)
        parts.push(`<text x="${left + gutter - 2 * CHAR}" y="${baseline(i)}" text-anchor="end" fill="${theme.muted}">${i + 1}</text>`);
      if (!line.length) return;
      const cols = columnsOf(line.map((t) => t.text).join(""));
      const spans = line.map((t) => `<tspan fill="${theme[t.kind]}">${escapeXml(t.text)}</tspan>`).join("");
      // The fixed length keeps the layout the same with any monospace font.
      parts.push(
        `<text xml:space="preserve" style="white-space:pre" x="${left + gutter}" y="${baseline(i)}" textLength="${(cols * CHAR).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${spans}</text>`,
      );
    });
    parts.push("</g>");
    return svgOutput("code.svg", width, height, parts.join(""), facts);
  }

  if (typeof OffscreenCanvas === "undefined")
    throw new ToolError("browser_unsupported", "This browser cannot draw PNG pictures in the background.", { fix: "Choose SVG instead." });
  const scale = 2;
  if (width * height * scale * scale > 40_000_000)
    throw new ToolError("too_large", "The picture would be too large for PNG.", { fix: "Choose SVG, or use less code." });
  const canvas = new OffscreenCanvas(width * scale, height * scale);
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  if (colors) {
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }
  const fill = (color: string) => (context.fillStyle = color);
  fill(theme.card);
  context.beginPath();
  context.roundRect(pad, pad, cardWidth, cardHeight, 10);
  context.fill();
  if (framed)
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
      fill(c);
      context.beginPath();
      context.arc(pad + 20 + i * 20, pad + 20, 6, 0, Math.PI * 2);
      context.fill();
    });
  context.font = `${SIZE}px ${FONT}`;
  if (framed && title) {
    fill(theme.muted);
    context.textAlign = "center";
    context.fillText(title, pad + cardWidth / 2, pad + 25);
  }
  // Squeeze or stretch the font to the same grid as the SVG.
  const stretch = CHAR / context.measureText("M").width;
  lines.forEach((line, i) => {
    if (options.numbers) {
      fill(theme.muted);
      context.textAlign = "right";
      context.fillText(String(i + 1), left + gutter - 2 * CHAR, baseline(i));
    }
    context.textAlign = "left";
    let column = 0;
    for (const token of line) {
      context.save();
      context.translate(left + gutter + column * CHAR, baseline(i));
      context.scale(stretch, 1);
      fill(theme[token.kind]);
      context.fillText(token.text, 0, 0);
      context.restore();
      column += columnsOf(token.text);
    }
  });
  const blob = await canvas.convertToBlob({ type: "image/png" });
  const output: FileOutput = { kind: "file", file: { name: "code.png", blob, type: "image/png" }, facts };
  return output;
};
