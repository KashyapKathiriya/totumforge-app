import Tesseract from "tesseract.js";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { MAX_PIXELS, makeCanvas } from "../../core/image";
import { openForEditing, pdfName, pdfResult } from "../../core/pdf-tools";
import { readPdf } from "../../core/pdfjs";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { addTextLayer, embedFont, type Word } from "./layer";

// Copied from node_modules by scripts/copy-assets.mjs, so nothing is fetched from another site.
const ASSETS = "/vendor/tesseract";
const FIX = "Type its password under More options.";

// Loading takes seconds, so the recognizer stays ready while this worker lives.
let recognizer: Promise<Tesseract.Worker> | null = null;
let report: (fraction: number) => void = () => {};

function load(): Promise<Tesseract.Worker> {
  const origin = self.location.origin;
  recognizer ??= Tesseract.createWorker("eng", Tesseract.OEM.LSTM_ONLY, {
    workerPath: `${origin}${ASSETS}/worker.min.js`,
    corePath: `${origin}${ASSETS}/core`,
    langPath: `${origin}${ASSETS}/lang`,
    workerBlobURL: false,
    logger: (message) => message.status === "recognizing text" && report(message.progress),
    errorHandler: () => {},
  }).catch((error: unknown) => {
    recognizer = null;
    throw new ToolError("asset_unavailable", "The text recognition files could not be loaded.", {
      fix: "Check your connection to this app and try again.",
      details: error instanceof Error ? error.message : String(error),
    });
  });
  return recognizer;
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const password = String(options.password);
  const target = await openForEditing(file, { password, fix: FIX });
  const pages = [...new Set(parsePages(String(options.pages), target.getPageCount(), file.name))];
  if (pages.length > 200) throw new ToolError("too_large", "That is more than 200 pages.", { fix: "Choose a range under Pages." });
  if (typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot draw pages in the background.", { fix: "Use a current browser." });

  const { task, pdf } = await readPdf(file, password, FIX);
  try {
    progress(0, "Loading text recognition");
    const worker = await load();
    const font = await embedFont(target);
    let words = 0;
    let skipped = 0;
    let confidence = 0;
    let read = 0;
    for (const [i, index] of pages.entries()) {
      signal.throwIfAborted();
      const page = await pdf.getPage(index + 1);
      if (options.skip) {
        const content = await page.getTextContent();
        if (content.items.reduce((sum, item) => sum + ("str" in item ? item.str.trim().length : 0), 0) > 20) {
          skipped++;
          continue;
        }
      }
      const scale = Number(options.dpi) / 72;
      const viewport = page.getViewport({ scale });
      const [width, height] = [Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height))];
      if (width * height > MAX_PIXELS)
        throw new ToolError("too_large", `Page ${index + 1} is too large to read.`, { fix: "Choose a lower sharpness." });
      const [canvas, context] = makeCanvas(width, height, `Page ${index + 1}`);
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport })
        .promise;
      report = (fraction) => progress((i + fraction) / pages.length, `Reading page ${i + 1} of ${pages.length}`);
      const { data } = await worker.recognize(await canvas.convertToBlob({ type: "image/png" }), {}, { blocks: true });
      const found: Word[] = (data.blocks ?? []).flatMap((block) =>
        block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) => line.words.map((word) => ({ text: word.text, box: word.bbox })))),
      );
      words += addTextLayer(target.getPage(index), font, found, scale);
      confidence += data.confidence;
      read++;
      canvas.width = canvas.height = 0;
      page.cleanup();
    }
    signal.throwIfAborted();
    const facts = [count(read, "page") + " read", count(words, "word")];
    if (read) facts.push(`${Math.round(confidence / read)}% confident`);
    if (skipped) facts.push(`${count(skipped, "page")} already had text`);
    return pdfResult(target, pdfName(file.name, "searchable"), facts);
  } finally {
    await task.destroy();
  }
};
