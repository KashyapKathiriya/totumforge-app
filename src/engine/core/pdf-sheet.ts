import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage, type RGB } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile } from "./contract";
import { sniffFile } from "./files";
import { encodeImage, makeCanvas, openImage } from "./image";
import { checkLetters, hexColor } from "./pdf-tools";

/** Writes running text down the pages of a new PDF, and starts a new page when one is full. */

export const INK = rgb(0.11, 0.13, 0.15);
export const GREY = rgb(0.4, 0.43, 0.46);
export const RULE = rgb(0.82, 0.84, 0.86);

export interface Style {
  size?: number;
  font?: PDFFont;
  color?: RGB;
}

export interface Sheet {
  pdf: PDFDocument;
  page: PDFPage;
  width: number;
  height: number;
  margin: number;
  /** The room between the side margins. */
  room: number;
  /** The top of the next line, from the bottom of the page. */
  y: number;
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  accent: RGB;
  addPage: () => void;
  /** Starts a new page unless this much height is left. */
  need: (height: number) => boolean;
}

export async function makeSheet(size: [number, number], margin: number, accent: string, family: "sans" | "serif" = "sans"): Promise<Sheet> {
  const pdf = await PDFDocument.create();
  const names =
    family === "serif"
      ? [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic]
      : [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique];
  const [regular, bold, italic] = await Promise.all(names.map((name) => pdf.embedFont(name)));
  const [width, height] = size;
  const sheet: Sheet = {
    pdf,
    page: pdf.addPage(size),
    width,
    height,
    margin,
    room: width - margin * 2,
    y: height - margin,
    regular,
    bold,
    italic,
    accent: hexColor(accent),
    addPage: () => {
      if (pdf.getPageCount() >= 100) throw new ToolError("too_large", "This would be over 100 pages.", { fix: "Make it shorter." });
      sheet.page = pdf.addPage(size);
      sheet.y = height - margin;
    },
    need: (wanted) => {
      if (sheet.y - wanted >= margin) return false;
      sheet.addPage();
      return true;
    },
  };
  return sheet;
}

/** Spaces that Intl writes, which the built-in fonts do not know. */
export const plainSpaces = (text: string) => text.replace(/[\u00a0\u2000-\u200a\u202f\t]/g, " ");

/** Breaks text into lines that fit. A word that is wider than the line is cut. */
export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of plainSpaces(text).split(/\r?\n/)) {
    checkLetters(font, paragraph);
    const fits = (line: string) => font.widthOfTextAtSize(line, size) <= width;
    let line = "";
    for (let word of paragraph.split(" ").filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word;
      if (fits(joined)) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      while (!fits(word) && word.length > 1) {
        let end = 1;
        while (end < word.length && fits(word.slice(0, end + 1))) end++;
        lines.push(word.slice(0, end));
        word = word.slice(end);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

interface WriteOptions extends Style {
  x?: number;
  width?: number;
  align?: "left" | "right" | "center";
  /** Line height as a share of the type size. */
  leading?: number;
}

/** Draws one line with its top at y. */
export function line(sheet: Sheet, text: string, y: number, options: WriteOptions = {}) {
  const { size = 10, font = sheet.regular, color = INK, x = sheet.margin, width = sheet.room, align = "left" } = options;
  const clean = plainSpaces(text);
  checkLetters(font, clean);
  const length = font.widthOfTextAtSize(clean, size);
  const left = align === "right" ? x + width - length : align === "center" ? x + (width - length) / 2 : x;
  sheet.page.drawText(clean, { x: left, y: y - size * 0.8, size, font, color });
}

/** Writes wrapped text at the current place and moves down. */
export function write(sheet: Sheet, text: string, options: WriteOptions = {}) {
  const { size = 10, font = sheet.regular, width = sheet.room, leading = 1.35 } = options;
  for (const part of wrap(text, font, size, width)) {
    sheet.need(size * leading);
    line(sheet, part, sheet.y, { ...options, size, font, width });
    sheet.y -= size * leading;
  }
}

export function rule(sheet: Sheet, y = sheet.y, color: RGB = RULE, thickness = 0.8, x = sheet.margin, width = sheet.room) {
  sheet.page.drawLine({ start: { x, y }, end: { x: x + width, y }, thickness, color });
}

/** A logo file as a picture inside the PDF. PNG and JPEG go in as they are. */
export async function embedPicture(pdf: PDFDocument, file: EngineFile): Promise<PDFImage> {
  const type = await sniffFile(file.blob);
  if (file.blob.size > 5 * 1024 ** 2) throw new ToolError("too_large", `${file.name} is over 5 MB.`, { fix: "Use a smaller logo." });
  try {
    if (type === "image/png") return await pdf.embedPng(await file.blob.arrayBuffer());
    if (type === "image/jpeg") return await pdf.embedJpg(await file.blob.arrayBuffer());
  } catch (error) {
    throw new ToolError("invalid_input", `${file.name} cannot be read.`, { fix: "Save it again as PNG or JPEG.", details: String(error) });
  }
  const image = await openImage(file);
  const [canvas, context] = makeCanvas(image.width, image.height, file.name);
  context.drawImage(image, 0, 0);
  image.close();
  return pdf.embedPng(await (await encodeImage(canvas, "png", 100)).arrayBuffer());
}
