/** Sets blocks of text on PDF pages with the built-in fonts, and DejaVu Sans for letters they lack. */
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "@cantoo/pdf-lib";
import { ToolError } from "./contract";
import type { Block, Span } from "./html-blocks";

export interface LayoutOptions {
  size: [number, number];
  margin: number;
  font: "sans" | "serif";
  fontSize: number;
  signal?: AbortSignal;
}
export interface LayoutResult {
  pdf: PDFDocument;
  /** Letters none of the fonts can write, each shown as "?". */
  unknown: Set<string>;
  /** Pictures that are not embedded PNG or JPEG. */
  skippedImages: number;
}

/**
 * DejaVu Sans, served by the app itself. It has the rupee and other currency signs, Greek, Cyrillic and many symbols.
 * Only a browser can fetch it, and only text that needs it does.
 */
const spareFontUrl = (name: string) => `${self.location.origin}/vendor/fonts/${name}.ttf`;
const SPARE_FONTS = ["DejaVuSans", "DejaVuSans-Bold"] as const;

/** For use without a network: everything that writing unusual letters asks for. */
export async function loadSpareFonts() {
  await import("@cantoo/fontkit");
  if (typeof self === "object" && self.location) await Promise.all(SPARE_FONTS.map((name) => fetch(spareFontUrl(name))));
}

async function spareFonts(pdf: PDFDocument, signal?: AbortSignal) {
  if (typeof self !== "object" || !self.location) return null;
  const fontkit = await import("@cantoo/fontkit");
  pdf.registerFontkit(fontkit);
  const load = async (name: string) => {
    const response = await fetch(spareFontUrl(name), { signal }).catch(() => null);
    if (!response?.ok)
      throw new ToolError("internal", "The font for these letters could not be loaded.", { fix: "Check the connection and try again." });
    return pdf.embedFont(await response.arrayBuffer(), { subset: true });
  };
  return { normal: await load(SPARE_FONTS[0]), bold: await load(SPARE_FONTS[1]) };
}

/** Every piece of text the blocks hold. */
const textOfBlocks = (blocks: Block[]) => JSON.stringify(blocks, (key, value) => (key === "src" ? undefined : value));

const MOST_PAGES = 2000;
const GRAY = rgb(0.45, 0.47, 0.5);
const LINE = rgb(0.82, 0.84, 0.86);
const SOFT = rgb(0.95, 0.96, 0.97);
const INK = rgb(0.08, 0.09, 0.1);
const LINK = rgb(0, 0.35, 0.65);

interface Fonts {
  normal: PDFFont;
  b: PDFFont;
  i: PDFFont;
  bi: PDFFont;
  code: PDFFont;
  codeB: PDFFont;
}
interface Piece {
  text: string;
  font: PDFFont;
  width: number;
  span: Span;
}

export async function layoutBlocks(blocks: Block[], options: LayoutOptions): Promise<LayoutResult> {
  const { size, margin, fontSize } = options;
  const pdf = await PDFDocument.create();
  const sans = options.font === "sans";
  const F = StandardFonts;
  const fonts: Fonts = {
    normal: await pdf.embedFont(sans ? F.Helvetica : F.TimesRoman),
    b: await pdf.embedFont(sans ? F.HelveticaBold : F.TimesRomanBold),
    i: await pdf.embedFont(sans ? F.HelveticaOblique : F.TimesRomanItalic),
    bi: await pdf.embedFont(sans ? F.HelveticaBoldOblique : F.TimesRomanBoldItalic),
    code: await pdf.embedFont(F.Courier),
    codeB: await pdf.embedFont(F.CourierBold),
  };
  const known = new Set(fonts.normal.getCharacterSet());
  const unknown = new Set<string>();
  const spare = [...textOfBlocks(blocks)].some((letter) => letter > "~" && !known.has(letter.codePointAt(0)!))
    ? await spareFonts(pdf, options.signal)
    : null;
  const extra = new Set(spare?.normal.getCharacterSet());
  /** Text cut where the font has to change. */
  const parts = (text: string, font: PDFFont) => {
    const other = [fonts.b, fonts.bi, fonts.codeB].includes(font) ? spare?.bold : spare?.normal;
    const found: { text: string; font: PDFFont }[] = [];
    for (const letter of text) {
      const use = !other || known.has(letter.codePointAt(0)!) ? font : other;
      const last = found.at(-1);
      if (last && last.font === use) last.text += letter;
      else found.push({ text: letter, font: use });
    }
    return found;
  };
  const measure = (text: string, font: PDFFont, points: number) =>
    parts(text, font).reduce((sum, part) => sum + part.font.widthOfTextAtSize(part.text, points), 0);
  const write = (text: string, at: { x: number; y: number; size: number; font: PDFFont; color?: ReturnType<typeof rgb> }) => {
    let { x } = at;
    for (const part of parts(text, at.font)) {
      page.drawText(part.text, { ...at, x, font: part.font });
      x += part.font.widthOfTextAtSize(part.text, at.size);
    }
  };
  const clean = (text: string) =>
    Array.from(text.replace(/\t/g, "    "), (letter) => {
      if (letter === "\n" || known.has(letter.codePointAt(0)!) || extra.has(letter.codePointAt(0)!)) return letter;
      if (/[\u200b-\u200f\ufe0f\u00ad]/.test(letter)) return "";
      if (/\s/.test(letter)) return " ";
      unknown.add(letter);
      return "?";
    }).join("");

  const width = size[0] - margin * 2;
  if (width < 72 || size[1] - margin * 2 < 72)
    throw new ToolError("invalid_input", "The margins leave no room on the page.", { fix: "Choose smaller margins." });
  let page: PDFPage = pdf.addPage(size);
  let y = size[1] - margin;
  const newPage = () => {
    options.signal?.throwIfAborted();
    if (pdf.getPageCount() >= MOST_PAGES)
      throw new ToolError("too_large", `This needs more than ${MOST_PAGES.toLocaleString("en")} pages.`, { fix: "Use a smaller part of it." });
    page = pdf.addPage(size);
    y = size[1] - margin;
  };
  const room = (height: number) => {
    if (y - height < margin && y < size[1] - margin) newPage();
  };

  const fontFor = (span: Span, bold: boolean) => {
    if (span.code) return span.b || bold ? fonts.codeB : fonts.code;
    if (span.b || bold) return span.i ? fonts.bi : fonts.b;
    return span.i ? fonts.i : fonts.normal;
  };
  /** Breaks spans into lines no wider than asked. */
  const wrap = (spans: Span[], max: number, points: number, bold = false): Piece[][] => {
    const lines: Piece[][] = [[]];
    let used = 0;
    const push = (text: string, font: PDFFont, span: Span) => {
      const w = measure(text, font, points);
      lines[lines.length - 1].push({ text, font, width: w, span });
      used += w;
    };
    const next = () => {
      lines.push([]);
      used = 0;
    };
    for (const span of spans) {
      const font = fontFor(span, bold);
      for (const word of clean(span.text).split(/(\n| +)/)) {
        if (!word) continue;
        if (word === "\n") next();
        else if (word[0] === " ") {
          if (used) push(word, font, span);
        } else {
          const w = measure(word, font, points);
          if (used + w > max && used) next();
          if (w <= max) push(word, font, span);
          else {
            // A word longer than the line is cut where it must be.
            let part = "";
            for (const letter of word) {
              if (part && used + measure(part + letter, font, points) > max) {
                push(part, font, span);
                next();
                part = "";
              }
              part += letter;
            }
            if (part) push(part, font, span);
          }
        }
      }
    }
    return lines;
  };
  const link = (url: string, x: number, bottom: number, w: number, h: number) => {
    const note = pdf.context.register(
      pdf.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [x, bottom, x + w, bottom + h],
        Border: [0, 0, 0],
        A: { Type: "Action", S: "URI", URI: PDFString.of(encodeURI(decodeURI(url)).replace(/[()\\]/g, "\\$&")) },
      }),
    );
    let list = page.node.Annots();
    if (!list) {
      list = pdf.context.obj([]);
      page.node.set(PDFName.of("Annots"), list);
    }
    list.push(note);
  };
  const drawLine = (line: Piece[], x: number, baseline: number, points: number, color = INK) => {
    let at = x;
    for (const piece of line) {
      const href = piece.span.href && /^(https?:|mailto:)[^\s]*$/i.test(piece.span.href) ? piece.span.href : "";
      if (piece.text.trim()) write(piece.text, { x: at, y: baseline, size: points, font: piece.font, color: href ? LINK : color });
      if (piece.span.strike)
        page.drawLine({
          start: { x: at, y: baseline + points * 0.3 },
          end: { x: at + piece.width, y: baseline + points * 0.3 },
          thickness: 0.6,
          color,
        });
      if (href)
        try {
          link(href, at, baseline - 2, piece.width, points + 2);
        } catch {
          // An address that cannot be written stays plain text.
        }
      at += piece.width;
    }
  };
  /** Draws wrapped text from the current height down, over pages as needed. */
  const flow = (lines: Piece[][], x: number, points: number, color = INK, each?: (baseline: number, first: boolean) => void) => {
    const step = points * 1.4;
    lines.forEach((line, i) => {
      room(step);
      y -= step;
      each?.(y + step * 0.25, i === 0);
      drawLine(line, x, y + step * 0.25, points, color);
    });
  };

  const images = new Map<string, PDFImage | null>();
  const embed = async (src: string) => {
    if (!images.has(src)) {
      let image: PDFImage | null = null;
      const match = /^data:image\/(png|jpe?g);base64,([a-z\d+/=\s]+)$/i.exec(src);
      if (match)
        try {
          const data = Uint8Array.from(atob(match[2].replace(/\s/g, "")), (c) => c.charCodeAt(0));
          image = match[1].toLowerCase() === "png" ? await pdf.embedPng(data) : await pdf.embedJpg(data);
        } catch {
          image = null;
        }
      images.set(src, image);
    }
    return images.get(src)!;
  };

  let skippedImages = 0;
  for (const [index, block] of blocks.entries()) {
    options.signal?.throwIfAborted();
    const gap = fontSize * 0.65;
    const indent = "quote" in block ? block.quote * 14 : 0;
    const bars = (top: number) => {
      // A bar beside each level of quoting, on the page where the block ends.
      for (let q = 0; q < indent / 14; q++)
        page.drawRectangle({ x: margin + q * 14 + 2, y, width: 2, height: Math.max(0, Math.min(top, size[1] - margin) - y), color: LINE });
    };
    if (block.type === "heading") {
      const points = fontSize * [2, 1.6, 1.3, 1.15, 1, 1][block.level - 1];
      const lines = wrap(block.spans, width, points, true);
      if (y < size[1] - margin) y -= points * 0.6;
      // A heading stays with at least two lines of what follows.
      room(lines.length * points * 1.4 + fontSize * 3);
      flow(lines, margin, points);
      y -= gap * 0.6;
    } else if (block.type === "paragraph") {
      room(fontSize * 1.4);
      const top = y;
      const before = page;
      flow(wrap(block.spans, width - indent, fontSize), margin + indent, fontSize, indent ? GRAY : INK);
      bars(before === page ? top : size[1] - margin);
      y -= gap;
    } else if (block.type === "item") {
      const x = margin + indent + block.depth * 18 + 18;
      flow(wrap(block.spans, size[0] - margin - x, fontSize), x, fontSize, INK, (baseline, first) => {
        const marker = clean(block.marker);
        if (first && marker) write(marker, { x: x - measure(marker, fonts.normal, fontSize) - 6, y: baseline, size: fontSize, font: fonts.normal });
      });
      y -= blocks[index + 1]?.type === "item" ? fontSize * 0.2 : gap;
    } else if (block.type === "code") {
      const points = fontSize * 0.88;
      const step = points * 1.35;
      const per = Math.max(8, Math.floor((width - indent - 12) / (points * 0.6)));
      const lines = clean(block.text)
        .split("\n")
        .flatMap((line) => (line ? Array.from({ length: Math.ceil(line.length / per) }, (_, i) => line.slice(i * per, (i + 1) * per)) : [""]));
      y -= 2;
      for (const line of lines) {
        room(step);
        y -= step;
        page.drawRectangle({ x: margin + indent, y, width: width - indent, height: step + 0.5, color: SOFT });
        write(line, { x: margin + indent + 6, y: y + step * 0.28, size: points, font: fonts.code, color: INK });
      }
      y -= gap;
    } else if (block.type === "table") {
      const columns = Math.max(1, ...block.rows.map((row) => row.length));
      const points = Math.max(5, fontSize * (columns > 6 ? 0.75 : 0.9));
      // Wide enough that two cells are not read back as one run of words.
      const pad = 6;
      // Columns share the width by how much they hold, with a smallest width for each.
      const wants = Array.from({ length: columns }, (_, c) =>
        Math.min(
          width,
          Math.max(
            24,
            ...block.rows
              .slice(0, 200)
              .map(
                (row, r) =>
                  // The header row is set in bold, which is wider.
                  (row[c] ?? []).reduce((sum, span) => sum + measure(clean(span.text).replace(/\n/g, " "), block.header && r === 0 ? fonts.b : fonts.normal, points), 0) + pad * 2 + 2,
              ),
          ),
        ),
      );
      const total = wants.reduce((a, b) => a + b, 0);
      const least = Math.min(24, width / columns);
      let widths = total <= width ? wants : wants.map((w) => Math.max(least, (w / total) * width));
      const over = widths.reduce((a, b) => a + b, 0);
      if (over > width) widths = widths.map((w) => (w / over) * width);
      const step = points * 1.35;
      const header = block.header ? block.rows[0] : null;
      const drawRow = (row: Span[][], head: boolean) => {
        const cells = widths.map((w, c) => wrap(row[c] ?? [], Math.max(1, w - pad * 2), points, head));
        const tall = Math.max(1, ...cells.map((cell) => cell.length));
        let done = 0;
        // A row taller than a page continues on the next one.
        while (done < tall) {
          let fit = Math.floor((y - margin - pad * 2) / step);
          if (fit < 1 || (tall - done > fit && fit < 3)) {
            newPage();
            if (header && !head) drawRow(header, true);
            fit = Math.max(1, Math.floor((y - margin - pad * 2) / step));
          }
          const count = Math.min(fit, tall - done);
          const height = count * step + pad * 2;
          let x = margin;
          widths.forEach((w, c) => {
            page.drawRectangle({ x, y: y - height, width: w, height, borderColor: LINE, borderWidth: 0.5, color: head ? SOFT : undefined });
            cells[c].slice(done, done + count).forEach((line, i) => drawLine(line, x + pad, y - pad - (i + 1) * step + step * 0.25, points));
            x += w;
          });
          y -= height;
          done += count;
        }
      };
      block.rows.forEach((row, r) => drawRow(row, block.header && r === 0));
      y -= gap;
    } else if (block.type === "image") {
      const image = await embed(block.src);
      if (!image) {
        skippedImages++;
        flow(wrap([{ text: `[Picture${block.alt ? `: ${block.alt}` : ""}]`, i: true }], width, fontSize), margin, fontSize, GRAY);
      } else {
        // Pictures are taken as 96 pixels to the inch, and shrunk to fit.
        const scale = Math.min(0.75, width / image.width, (size[1] - margin * 2) / image.height);
        const [w, h] = [image.width * scale, image.height * scale];
        room(h);
        y -= h;
        page.drawImage(image, { x: margin, y, width: w, height: h });
      }
      y -= gap;
    } else if (block.type === "rule") {
      room(gap * 2);
      y -= gap;
      page.drawLine({ start: { x: margin, y }, end: { x: size[0] - margin, y }, thickness: 0.8, color: LINE });
      y -= gap;
    } else if (y < size[1] - margin) newPage();
  }
  return { pdf, unknown, skippedImages };
}
