import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";

/**
 * PDF.js expects a page. Tools run in a worker, so this gives it canvases that work without one.
 * PDF.js would also start a worker of its own. It uses the code below in this one when it finds it here.
 */
Object.assign(globalThis, { pdfjsWorker: pdfWorker });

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
/** Color filters need a page. Without them a few rare effects are left out. */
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

// Copied from node_modules by scripts/copy-assets.mjs, so nothing is fetched from another site.
const files = () => `${self.location.origin}/vendor/pdfjs`;

export const openForDrawing = (data: ArrayBuffer, password: string) =>
  pdfjs.getDocument({
    data,
    password: password || undefined,
    CanvasFactory: Canvases,
    FilterFactory: NoFilters,
    // Letters are drawn as shapes, because a worker cannot load fonts into the page.
    disableFontFace: true,
    useSystemFonts: false,
    cMapUrl: `${files()}/cmaps/`,
    cMapPacked: true,
    // Both settings stop PDF.js from asking the page, which is not there.
    useWorkerFetch: true,
    disableWorkerRendering: true,
    standardFontDataUrl: `${files()}/standard_fonts/`,
    wasmUrl: `${files()}/wasm/`,
    iccUrl: `${files()}/iccs/`,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
export type DrawingTask = ReturnType<typeof openForDrawing>;
