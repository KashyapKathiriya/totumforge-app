import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
// The declaration for this import is in tools/pdf-to-images/pdf-worker.d.ts.
import * as pdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { ToolError, type EngineFile } from "./contract";
import { damagedPdf, lockedPdf } from "./pdf";

export { pdfjs };

/** PDF.js uses the worker code in this thread when it finds it here. */
Object.assign(globalThis, { pdfjsWorker: pdfWorker });

/** Canvases that work without a page. */
class Canvases {
  getNoAlphaContext = (canvas: OffscreenCanvas) => canvas.getContext("2d", { alpha: false });
  create(width: number, height: number) {
    const canvas = new OffscreenCanvas(Math.max(1, width), Math.max(1, height));
    return { canvas, context: canvas.getContext("2d") };
  }
  reset(entry: { canvas: OffscreenCanvas }, width: number, height: number) {
    entry.canvas.width = Math.max(1, width);
    entry.canvas.height = Math.max(1, height);
  }
  destroy(entry: { canvas: OffscreenCanvas | null; context: unknown }) {
    if (entry.canvas) entry.canvas.width = entry.canvas.height = 0;
    entry.canvas = entry.context = null;
  }
}
class NoFilters {
  addFilter = () => "none";
  addHCMFilter = () => "none";
  addAlphaFilter = () => "none";
  addLuminosityFilter = () => "none";
  addHighlightHCMFilter = () => "none";
  addKnockoutFilter = () => "none";
  addSelectionHCMFilter = () => "none";
  addSelectionFilter = () => "none";
  createSelectionStyle = () => null;
  destroy() {}
}

/** Opens a PDF for reading its text or drawing its pages. The caller destroys the task. */
/** "details" hands pictures over as bytes, and says what each font is called. */
export async function readPdf(file: EngineFile, password: string, fix: string, { details = false } = {}) {
  // Copied from node_modules by scripts/copy-assets.mjs, so nothing is fetched from another site.
  const files = typeof self === "object" && self.location ? `${self.location.origin}/vendor/pdfjs` : undefined;
  const task = pdfjs.getDocument({
    data: await file.blob.arrayBuffer(),
    password: password || undefined,
    CanvasFactory: Canvases,
    FilterFactory: NoFilters,
    disableFontFace: true,
    useSystemFonts: false,
    ...(details && { isOffscreenCanvasSupported: false, isImageDecoderSupported: false, fontExtraProperties: true }),
    ...(files && {
      cMapUrl: `${files}/cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${files}/standard_fonts/`,
      wasmUrl: `${files}/wasm/`,
      iccUrl: `${files}/iccs/`,
      useWorkerFetch: true,
    }),
    disableWorkerRendering: true,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  } as Parameters<typeof pdfjs.getDocument>[0]);
  try {
    return { task, pdf: await task.promise };
  } catch (error) {
    await task.destroy();
    const { name, message } = error as Error;
    if (name === "PasswordException") throw lockedPdf(file, { password, fix });
    if (error instanceof ToolError) throw error;
    throw damagedPdf(file, undefined, message);
  }
}
