import { PDFOperator, PDFOperatorNames, setCharacterSqueeze, StandardFonts, type PDFDocument, type PDFFont, type PDFPage } from "@cantoo/pdf-lib";
import { drawUpright } from "../../core/pdf-tools";

export interface Word {
  text: string;
  /** Pixels of the drawn page, from its top left. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

/** Text rendering mode 3 puts letters on the page without painting them, so they can be searched and copied. */
const invisible = () => PDFOperator.of(PDFOperatorNames.SetTextRenderingMode, ["3"]);

export const embedFont = (pdf: PDFDocument) => pdf.embedFont(StandardFonts.Helvetica);

/** Lays the recognized words over their places. Returns how many could be written. */
export function addTextLayer(page: PDFPage, font: PDFFont, words: Word[], scale: number): number {
  const known = new Set(font.getCharacterSet());
  let written = 0;
  drawUpright(page, (_, height) => {
    page.pushOperators(invisible());
    for (const { text, box } of words) {
      const clean = Array.from(text.normalize("NFKC"))
        .filter((c) => known.has(c.codePointAt(0)!))
        .join("")
        .trim();
      const width = (box.x1 - box.x0) / scale;
      const tall = (box.y1 - box.y0) / scale;
      if (!clean || width <= 0 || tall <= 0) continue;
      const size = Math.max(1, tall);
      // Stretched sideways so that the letters cover the same width as in the picture.
      page.pushOperators(setCharacterSqueeze((width / font.widthOfTextAtSize(clean, size)) * 100));
      page.drawText(clean, { x: box.x0 / scale, y: height - box.y1 / scale + tall * 0.2, size, font });
      written++;
    }
    page.pushOperators(setCharacterSqueeze(100));
  });
  return written;
}
