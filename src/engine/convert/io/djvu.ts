/** DjVu books, turned into pictures one page at a time, so that a book of hundreds of pages does not need them all in memory. */
import { PDFDocument } from "@cantoo/pdf-lib";
import { zipSync } from "fflate";
import { ToolError, type EngineFile } from "../../core/contract";
import { openDjvu } from "../../core/djvu";
import { baseName, safeName } from "../../core/files";
import { encodeImage, makeCanvas, MAX_PIXELS } from "../../core/image";
import { pdfBlob } from "../../core/pdf-tools";
import { count } from "../../core/text";
import type { Settings } from "../hubs";

type Parts = { suffix?: string; body: BlobPart }[];

/** Far more than any book, and only a stop for a file that is not one. */
export const MOST_PAGES = 5000;

export async function convertDjvu(file: EngineFile, to: string, settings: Settings): Promise<Parts> {
  const book = await openDjvu(file);
  try {
    if (book.pages < 1) throw new ToolError("invalid_input", `${file.name} has no pages.`, { fix: "The file may be damaged." });
    if (book.pages > MOST_PAGES) throw new ToolError("too_large", `${file.name} has over ${MOST_PAGES.toLocaleString("en")} pages.`, { fix: "Split it with DjVuLibre first, then convert the parts." });
    const io = await import("./image");
    const name = safeName(baseName(file.name));
    const digits = String(book.pages).length;
    const pdf = to === "pdf" ? await PDFDocument.create() : undefined;
    const comic: Record<string, Uint8Array> = {};
    const parts: Parts = [];
    for (let index = 0; index < book.pages; index++) {
      settings.signal.throwIfAborted();
      settings.progress(index / book.pages, `Page ${index + 1} of ${book.pages}`);
      const { width, height, dpi } = book.info(index, settings.dpi);
      if (width * height > MAX_PIXELS)
        throw new ToolError("too_large", `Page ${index + 1} is too large to draw.`, { fix: "Choose a lower sharpness." });
      const { pixels } = book.render(index, settings.dpi);
      const [canvas, context] = makeCanvas(width, height, `Page ${index + 1}`);
      context.putImageData(new ImageData(pixels, width, height), 0, 0);
      const label = `${name} ${String(index + 1).padStart(digits, "0")}`;
      if (pdf) {
        const jpeg = new Uint8Array(await (await encodeImage(canvas, "jpeg", settings.quality)).arrayBuffer());
        const scale = 72 / (settings.dpi || dpi || 300);
        const page = pdf.addPage([width * scale, height * scale]);
        page.drawImage(await pdf.embedJpg(jpeg), { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
      } else if (to === "cbz") {
        comic[`${String(index + 1).padStart(4, "0")}.jpg`] = new Uint8Array(await new Blob([await io.write({ name: label, canvas }, "jpg", settings)]).arrayBuffer());
      } else {
        parts.push({ suffix: book.pages > 1 ? label : undefined, body: await io.write({ name: label, canvas }, to, settings) });
      }
      // The page is let go as soon as it is saved.
      canvas.width = canvas.height = 0;
    }
    settings.notes.add(count(book.pages, "page"));
    if (pdf) return [{ body: await pdfBlob(pdf) }];
    if (to === "cbz") return [{ body: zipSync(comic, { level: 0 }) as Uint8Array<ArrayBuffer> }];
    return parts;
  } finally {
    book.close();
  }
}
