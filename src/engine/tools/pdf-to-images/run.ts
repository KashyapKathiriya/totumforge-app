import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, extensionFor, formatBytes, safeName } from "../../core/files";
import { encodeImage, makeCanvas, MAX_PIXELS } from "../../core/image";
import { checkPdf, damagedPdf, lockedPdf } from "../../core/pdf";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { openForDrawing } from "../../core/pdf-draw";

/** PDF sizes are in points, and an inch has 72 of them. */
const POINTS = 72;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  if (typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot draw pages in the background.", {
      fix: "Update it, or use a current version of Chrome, Edge, Firefox or Safari.",
    });
  await checkPdf(file);
  progress(0, "Opening");
  const password = String(options.password);
  const task = openForDrawing(await file.blob.arrayBuffer(), password);
  try {
    const pdf = await task.promise.catch((error: Error) => {
      throw error.name === "PasswordException"
        ? lockedPdf(file, { password, fix: "Type its password under More options." })
        : damagedPdf(file, undefined, error.message);
    });
    const pages = parsePages(String(options.pages), pdf.numPages, file.name);
    const scale = Number(options.dpi) / POINTS;
    const format = String(options.format);
    const base = safeName(baseName(file.name));
    const digits = String(pdf.numPages).length;
    const images: EngineFile[] = [];
    for (const [i, index] of [...new Set(pages)].entries()) {
      signal.throwIfAborted();
      progress(i / pages.length, `Page ${i + 1} of ${pages.length}`);
      const page = await pdf.getPage(index + 1);
      const viewport = page.getViewport({ scale });
      const [width, height] = [Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height))];
      if (width * height > MAX_PIXELS)
        throw new ToolError("too_large", `Page ${index + 1} would be ${width} × ${height} pixels.`, { fix: "Choose a lower sharpness." });
      const [canvas, context] = makeCanvas(width, height, `Page ${index + 1}`);
      // Pages have no color of their own, and every reader shows them on white.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport })
        .promise;
      const blob = await encodeImage(canvas, format, Number(options.quality));
      images.push({ name: `${base} ${String(index + 1).padStart(digits, "0")}.${extensionFor(blob.type)}`, blob, type: blob.type });
      canvas.width = canvas.height = 0;
      page.cleanup();
    }
    signal.throwIfAborted();
    return packFiles(images, `${base} images`, [
      `${options.dpi} DPI`,
      formatBytes(images.reduce((sum, image) => sum + image.blob.size, 0)),
      count(images.length, "picture"),
    ]);
  } finally {
    await task.destroy();
  }
};
