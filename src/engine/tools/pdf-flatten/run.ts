import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { encodeImage, makeCanvas, MAX_PIXELS } from "../../core/image";
import { pdfName, pdfResult } from "../../core/pdf-tools";
import { readPdf } from "../../core/pdfjs";
import { count } from "../../core/text";

/** Turns drawn pixels gray, or to pure black and white. */
function recolor(data: Uint8ClampedArray, bw: boolean) {
  for (let i = 0; i < data.length; i += 4) {
    let light = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    if (bw) light = light < 170 ? 0 : 255;
    data[i] = data[i + 1] = data[i + 2] = light;
  }
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  if (typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot draw pages in the background.", {
      fix: "Update it, or use a current version of Chrome, Edge, Firefox or Safari.",
    });
  const { task, pdf } = await readPdf(file, String(options.password), "Type its password under More options.");
  const out = await PDFDocument.create();
  try {
    if (pdf.numPages > 300) throw new ToolError("too_large", `${file.name} has over 300 pages.`, { fix: "Split it first with Split PDF." });
    const scale = Number(options.dpi) / 72;
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      progress((number - 1) / pdf.numPages, `Page ${number} of ${pdf.numPages}`);
      const page = await pdf.getPage(number);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale });
      const [width, height] = [Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height))];
      if (width * height > MAX_PIXELS)
        throw new ToolError("too_large", `Page ${number} would be ${width} × ${height} pixels.`, { fix: "Choose a lower sharpness." });
      const [canvas, context] = makeCanvas(width, height, `Page ${number}`);
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport })
        .promise;
      if (options.color !== "color") {
        const pixels = context.getImageData(0, 0, width, height);
        recolor(pixels.data, options.color === "bw");
        context.putImageData(pixels, 0, 0);
      }
      // Black and white has hard edges, which JPEG would blur.
      const blob = await encodeImage(canvas, options.color === "bw" ? "png" : "jpeg", 85);
      const bytes = await blob.arrayBuffer();
      const image = blob.type === "image/png" ? await out.embedPng(bytes) : await out.embedJpg(bytes);
      out.addPage([size.width, size.height]).drawImage(image, { x: 0, y: 0, width: size.width, height: size.height });
      canvas.width = canvas.height = 0;
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return pdfResult(out, pdfName(file.name, "flattened"), [count(out.getPageCount(), "page")]);
};
