import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { pdfjs, readPdf } from "../../core/pdfjs";
import { parsePages } from "../../core/ranges";
import { count, textOutput } from "../../core/text";
import { readingOrder, type Piece } from "./order";

const MOST = 2000;
const PICTURES = () => new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject]);

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const { task, pdf } = await readPdf(file, String(options.password), "Type its password under More options.");
  try {
    const pages = parsePages(String(options.pages), pdf.numPages, file.name);
    if (pages.length > MOST) throw new ToolError("too_large", `That is over ${MOST} pages.`, { fix: "Choose a page range." });
    const texts: { number: number; text: string }[] = [];
    const scans: number[] = [];
    for (const [i, index] of pages.entries()) {
      signal.throwIfAborted();
      progress(i / pages.length, `Page ${index + 1}`);
      const page = await pdf.getPage(index + 1);
      const content = await page.getTextContent();
      const turn = page.rotate;
      const pieces: Piece[] = [];
      let stored = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        stored += item.str + (item.hasEOL ? "\n" : "");
        if (!item.str.trim()) continue;
        const [, , , , x, y] = item.transform as number[];
        const height = item.height || Math.hypot(item.transform[2], item.transform[3]) || 10;
        // Turns the position so that it matches the page as shown.
        const [px, py] = turn === 90 ? [y, -x] : turn === 180 ? [-x, -y] : turn === 270 ? [-y, x] : [x, y];
        pieces.push({ text: item.str, x: turn === 180 ? px - item.width : px, y: py, width: item.width, height });
      }
      const text = (options.order === "stored" ? stored : readingOrder(pieces).join("\n")).trim();
      if (text.length < 16) {
        const { fnArray } = await page.getOperatorList();
        const pictures = PICTURES();
        if (fnArray.some((op) => pictures.has(op))) scans.push(index + 1);
      }
      texts.push({ number: index + 1, text });
      page.cleanup();
    }
    const found = texts.some((page) => page.text);
    const ocr = "Turn the pages into pictures with PDF to images, then read them with Image to text (English OCR).";
    if (!found && scans.length)
      throw new ToolError("invalid_input", `${file.name} looks like a scan. Its pages are pictures without text.`, { fix: ocr });
    if (!found)
      throw new ToolError("invalid_input", `${file.name} has no text on these pages.`, {
        fix: `If you can see words there, they are drawn as shapes. ${ocr}`,
      });
    const value = texts
      .map(({ number, text }) => {
        const body = text || (scans.includes(number) ? "[This page looks like a scan. Use Image to text to read it.]" : "");
        return options.markers && texts.length > 1 ? `--- Page ${number} ---\n${body}` : body;
      })
      .join("\n\n");
    const facts = [count(texts.length, "page"), count(value.split(/\s+/).filter(Boolean).length, "word")];
    if (scans.length) facts.push(`Looks scanned: page ${scans.slice(0, 10).join(", ")}${scans.length > 10 ? "…" : ""}. Use OCR for these`);
    return { ...textOutput(value, facts), wrap: true };
  } finally {
    await task.destroy();
  }
};
