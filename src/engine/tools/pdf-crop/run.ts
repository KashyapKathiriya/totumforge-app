import { popGraphicsState, pushGraphicsState, rectangle, clip, endPath, type PDFPage } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { MM, PAPER, pageView, pdfName, pdfResult, openForEditing } from "../../core/pdf-tools";
import { readPdf } from "../../core/pdfjs";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { inkBounds } from "./bounds";

/** Crops to a box given in the reader's view, from its lower left corner. */
function cropTo(page: PDFPage, left: number, bottom: number, right: number, top: number) {
  const { matrix: m } = pageView(page);
  const point = (u: number, v: number) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
  const [a, b] = [point(left, bottom), point(right, top)];
  page.setCropBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
}

/** Scales the page in place onto the middle of a sheet, so links and form fields stay. */
function resize(page: PDFPage, paper: [number, number]) {
  const box = page.getCropBox();
  const view = pageView(page);
  const [short, long] = paper;
  const [sheetWidth, sheetHeight] = view.width > view.height ? [long, short] : [short, long];
  const scale = Math.min(sheetWidth / view.width, sheetHeight / view.height);
  const sideways = view.width !== box.width;
  const [width, height] = sideways ? [sheetHeight, sheetWidth] : [sheetWidth, sheetHeight];

  // What was cut off before must not show up in the new white borders.
  page.node.normalize();
  const { context } = page.doc;
  const start = context.contentStream([pushGraphicsState(), rectangle(box.x, box.y, box.width, box.height), clip(), endPath()]);
  const end = context.contentStream([popGraphicsState()]);
  page.node.wrapContentStreams(context.register(start), context.register(end));

  page.scaleContent(scale, scale);
  page.scaleAnnotations(scale, scale);
  const x = scale * (box.x + box.width / 2) - width / 2;
  const y = scale * (box.y + box.height / 2) - height / 2;
  page.setMediaBox(x, y, width, height);
  page.setCropBox(x, y, width, height);
  page.setBleedBox(x, y, width, height);
  page.setTrimBox(x, y, width, height);
  page.setArtBox(x, y, width, height);
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const password = String(options.password);
  const mode = String(options.mode);
  const fix = "Type its password under More options.";
  if (mode === "auto" && typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot draw pages to find their edges.", { fix: "Crop by margins instead." });
  const pdf = await openForEditing(file, { password, fix });
  const pages = pdf.getPages();
  const chosen = [...new Set(parsePages(String(options.pages), pages.length, file.name))];
  const margins = ["left", "bottom", "right", "top"].map((side) => Number(options[side]) * MM);
  const reader = mode === "auto" ? await readPdf(file, password, fix) : undefined;
  let empty = 0;
  try {
    for (const [i, index] of chosen.entries()) {
      signal.throwIfAborted();
      progress(i / chosen.length, `Page ${index + 1}`);
      const page = pages[index];
      const { width, height } = pageView(page);
      if (mode === "size") resize(page, PAPER[String(options.size)]);
      else if (mode === "margins") {
        const [l, b, r, t] = margins;
        if (l + r >= width - 10 || b + t >= height - 10)
          throw new ToolError("invalid_input", `The margins leave nothing of page ${index + 1}.`, { fix: "Make them smaller." });
        cropTo(page, l, b, width - r, height - t);
      } else {
        const shown = await reader!.pdf.getPage(index + 1);
        // 72 DPI, or less for huge pages.
        const scale = Math.min(1, 2000 / Math.max(width, height));
        const viewport = shown.getViewport({ scale });
        const canvas = new OffscreenCanvas(Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height)));
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await shown.render({
          canvas: canvas as unknown as HTMLCanvasElement,
          canvasContext: context as unknown as CanvasRenderingContext2D,
          viewport,
        }).promise;
        const ink = inkBounds(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        shown.cleanup();
        if (!ink) {
          empty++;
          continue;
        }
        const keep = Number(options.padding) * MM;
        cropTo(
          page,
          Math.max(0, ink.left / scale - keep),
          Math.max(0, height - ink.bottom / scale - keep),
          Math.min(width, ink.right / scale + keep),
          Math.min(height, height - ink.top / scale + keep),
        );
      }
    }
  } finally {
    await reader?.task.destroy();
  }
  const done = `${count(chosen.length - empty, "page")} ${mode === "size" ? "resized" : "cropped"}`;
  const facts = [done];
  if (mode !== "size") facts.push("Cropped parts are hidden, not deleted");
  if (empty) facts.push(`${count(empty, "empty page")} left as before`);
  return pdfResult(pdf, pdfName(file.name, mode === "size" ? String(options.size).toUpperCase() : "cropped"), facts);
};
