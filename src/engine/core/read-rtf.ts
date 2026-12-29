/** Rich Text Format into blocks: headings, styled text, lists, tables, pictures and page breaks. */
import { ToolError } from "./contract";
import type { Block, Span } from "./html-blocks";
import { dataUrl } from "./ooxml";

/** Groups that hold settings rather than words. */
const SKIP = new Set(
  "fonttbl colortbl stylesheet info header headerl headerr headerf footer footerl footerr footerf footnote annotation themedata datastore listtable listoverridetable generator fldinst xmlnstbl rsidtbl mmathPr object nonshppict".split(
    " ",
  ),
);
const LETTERS: Record<string, string> = {
  tab: " ",
  emdash: "—",
  endash: "–",
  lquote: "‘",
  rquote: "’",
  ldblquote: "“",
  rdblquote: "”",
  bullet: "•",
  emspace: " ",
  enspace: " ",
};

interface State {
  b?: boolean;
  i?: boolean;
  strike?: boolean;
  skip: boolean;
  /** Bytes each \u character is followed by, for readers that cannot show it. */
  uc: number;
}

export function readRtf(source: string, name: string): Block[] {
  if (!source.startsWith("{\\rtf"))
    throw new ToolError("unsupported_format", `${name} is not a Rich Text file.`, { fix: "Save it as .rtf or .docx in a word processor." });
  // Heading styles are named in the style sheet.
  const headings = new Map<number, number>();
  for (const match of source.matchAll(/\\s(\d+)[^{};]*? heading (\d);/gi)) headings.set(Number(match[1]), Number(match[2]));
  const ansi = new TextDecoder("windows-1252");

  const blocks: Block[] = [];
  let spans: Span[] = [];
  let cells: Span[][] = [];
  let rows: Span[][][] = [];
  let level = 0;
  let item = false;
  let marker = "";
  let inTable = false;
  let state: State = { skip: false, uc: 1 };
  const stack: State[] = [];
  let skipLetters = 0;
  let picture: { type: string; hex: string; depth: number } | null = null;
  let listText: number | null = null;

  const put = (text: string) => {
    if (state.skip) return;
    if (listText !== null) {
      marker += text;
      return;
    }
    const style = { b: state.b || undefined, i: state.i || undefined, strike: state.strike || undefined };
    const last = spans.at(-1);
    if (last && last.text !== "\n" && text !== "\n" && last.b === style.b && last.i === style.i && last.strike === style.strike) last.text += text;
    else spans.push(text === "\n" ? { text } : { ...style, text });
  };
  const endTable = () => {
    if (rows.length) blocks.push({ type: "table", rows, header: false });
    rows = [];
  };
  const endParagraph = () => {
    if (inTable) return put("\n");
    endTable();
    if (spans.some((span) => span.text.trim())) {
      if (level) blocks.push({ type: "heading", level: Math.min(6, level), spans: spans.map(({ text }) => ({ text })) });
      else if (item) blocks.push({ type: "item", spans, depth: 0, marker: /\d/.test(marker) ? `${parseInt(marker, 10)}.` : "•", quote: 0 });
      else blocks.push({ type: "paragraph", spans, quote: 0 });
    }
    spans = [];
    marker = "";
  };

  const token = /\\'([0-9a-fA-F]{2})|\\([a-zA-Z]+)(-?\d+)? ?|\\([^a-zA-Z])|([{}])|([^\\{}\r\n]+)|[\r\n]+/g;
  for (let match = token.exec(source); match; match = token.exec(source)) {
    const [, hex, word, value, symbol, brace, text] = match;
    if (brace === "{") {
      stack.push({ ...state });
    } else if (brace === "}") {
      if (picture && stack.length === picture.depth) {
        const bytes = Uint8Array.from(picture.hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
        if (bytes.length) blocks.push({ type: "image", src: dataUrl(bytes, picture.type), alt: "" });
        picture = null;
      }
      if (listText !== null && stack.length === listText) listText = null;
      state = stack.pop() ?? state;
    } else if (hex) {
      if (skipLetters) skipLetters--;
      else put(ansi.decode(Uint8Array.of(parseInt(hex, 16))));
    } else if (symbol) {
      if (symbol === "*") state.skip = true;
      else if ("\\{}".includes(symbol)) put(symbol);
      else if (symbol === "~") put("\u00a0");
      else if (symbol === "_") put("-");
      else if (symbol === "\n" || symbol === "\r") endParagraph();
    } else if (word) {
      const n = value === undefined ? undefined : Number(value);
      if (word === "shppict") state.skip = false;
      else if (word === "pict") {
        state.skip = true;
        picture = { type: "", hex: "", depth: stack.length };
      } else if (word === "pngblip" || word === "jpegblip") {
        if (picture) picture.type = word === "pngblip" ? "image/png" : "image/jpeg";
      } else if (word === "listtext" || word === "pntext") {
        item = true;
        marker = "";
        state.skip = false;
        listText = stack.length;
      } else if (SKIP.has(word)) state.skip = true;
      else if (word === "bin") token.lastIndex += n ?? 0;
      else if (word === "uc") state.uc = n ?? 1;
      else if (word === "u" && n !== undefined) {
        put(String.fromCharCode(n < 0 ? n + 65536 : n));
        skipLetters = state.uc;
      } else if (word === "b") state.b = n !== 0;
      else if (word === "i") state.i = n !== 0;
      else if (word === "strike") state.strike = n !== 0;
      else if (word === "plain") state.b = state.i = state.strike = false;
      else if (word === "pard") {
        level = 0;
        item = false;
        inTable = false;
      } else if (word === "s") level = headings.get(n ?? -1) ?? level;
      else if (word === "outlinelevel") level = (n ?? 0) + 1;
      else if (word === "ls" && n) item = true;
      else if (word === "intbl") inTable = true;
      else if (word === "cell") {
        cells.push(spans);
        spans = [];
      } else if (word === "row") {
        if (cells.length) rows.push(cells);
        cells = [];
        inTable = false;
      } else if (word === "par" || word === "sect") endParagraph();
      else if (word === "line") put("\n");
      else if (word === "page") {
        endParagraph();
        if (!state.skip) blocks.push({ type: "page" });
      } else if (LETTERS[word]) put(LETTERS[word]);
    } else if (text) {
      if (picture?.type) {
        picture.hex += text.replace(/[^0-9a-fA-F]/g, "");
        continue;
      }
      const rest = text.slice(skipLetters);
      skipLetters = Math.max(0, skipLetters - text.length);
      if (rest) put(rest);
    }
  }
  inTable = false;
  endParagraph();
  endTable();
  return blocks;
}
