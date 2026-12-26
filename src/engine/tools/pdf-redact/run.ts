import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { MAX_PIXELS, makeCanvas } from "../../core/image";
import { pdfName } from "../../core/pdf-tools";
import { readPdf } from "../../core/pdfjs";
import { count, textOutput } from "../../core/text";
import { boxOf, matchRuns, normal, runBox, type Area, type Run } from "./find";

const FIX = "Type its password under More options.";
const MOST_PAGES = 300;

export function readAreas(json: string, pages: number): Area[] {
  const fail = () => new ToolError("invalid_input", "The list of areas cannot be read.", { fix: "Draw the areas again." });
  let list: unknown;
  try {
    list = JSON.parse(json.trim() || "[]");
  } catch {
    throw fail();
  }
  if (!Array.isArray(list) || list.length > 5000) throw fail();
  return (list as Area[]).map((area) => {
    const { page, x, y, w, h } = area ?? {};
    if (![page, x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || !Number.isInteger(page)) throw fail();
    if (page < 1 || page > pages)
      throw new ToolError("invalid_input", `There is no page ${page}.`, { fix: `This file has ${count(pages, "page")}.` });
    return { page, x, y, w, h };
  });
}

type Source = Awaited<ReturnType<typeof readPdf>>["pdf"];

/** Every place the words appear, in the page text and in notes and form fields. */
export async function findText(pdf: Source, terms: string[], signal: AbortSignal): Promise<{ areas: Area[]; missing: string[] }> {
  const areas: Area[] = [];
  const found = new Set<string>();
  for (let number = 1; number <= pdf.numPages; number++) {
    signal.throwIfAborted();
    const page = await pdf.getPage(number);
    const view = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const runs = content.items.filter((item) => "str" in item && item.str) as Run[];
    const match = matchRuns(runs, terms);
    match.found.forEach((term) => found.add(term));
    for (const i of match.hit) areas.push(runBox(runs[i], view, number));
    for (const note of await page.getAnnotations()) {
      const said = [note.fieldValue, note.contentsObj?.str, note.buttonValue, ...(note.textContent ?? [])].flat().join(" ");
      for (const term of terms)
        if (normal(term) && normal(said).includes(normal(term))) {
          found.add(term);
          const [x0, y0, x1, y1] = note.rect;
          areas.push(
            boxOf(
              [
                [x0, y0],
                [x1, y1],
              ],
              view,
              number,
            ),
          );
        }
    }
  }
  return { areas, missing: terms.filter((term) => !found.has(term)) };
}

/** Opens the result again and makes sure that nothing but pictures is in it. */
export async function checkResult(bytes: Uint8Array, pages: number) {
  const { task, pdf } = await readPdf({ name: "result.pdf", blob: new Blob([bytes as Uint8Array<ArrayBuffer>]) }, "", FIX);
  try {
    let clean = pdf.numPages === pages && !(await pdf.getOutline())?.length && !(await pdf.getAttachments());
    for (let number = 1; clean && number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      clean = !(await page.getTextContent()).items.length && !(await page.getAnnotations()).length;
    }
    if (!clean)
      throw new ToolError("internal", "The check of the redacted file failed, so it was not kept.", { fix: "Do not share a copy of this file." });
  } finally {
    await task.destroy();
  }
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no file yet.", { fix: "Add a PDF." });
  const { task, pdf } = await readPdf(file, String(options.password), FIX);
  try {
    if (pdf.numPages > MOST_PAGES) throw new ToolError("too_large", `${file.name} has more than ${MOST_PAGES} pages.`, { fix: "Split it first." });
    if (options.action === "info") return textOutput(JSON.stringify({ pages: pdf.numPages }), [], "json");
    const terms = String(options.terms)
      .split("\n")
      .map((term) => term.trim())
      .filter(Boolean)
      .slice(0, 100);
    const drawn = readAreas(String(options.areas), pdf.numPages);
    if (!terms.length && !drawn.length)
      throw new ToolError("invalid_input", "Nothing is marked for removal yet.", { fix: "Draw over a page, or type words to find." });
    const { areas: matched, missing } = await findText(pdf, terms, signal);
    if (missing.length)
      throw new ToolError("invalid_input", `Not found: ${missing.map((term) => `“${term}”`).join(", ")}.`, {
        fix: "Check the spelling. Words inside pictures or scans cannot be searched, so draw over them instead.",
      });
    if (options.action === "find") return textOutput(JSON.stringify(matched), [count(matched.length, "place")], "json");
    const areas = [...drawn, ...matched];
    if (typeof OffscreenCanvas !== "function")
      throw new ToolError("browser_unsupported", "This browser cannot draw pages in the background.", { fix: "Use a current browser." });

    const out = await PDFDocument.create();
    const scale = Number(options.dpi) / 72;
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      progress((number - 1) / pdf.numPages, `Page ${number} of ${pdf.numPages}`);
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale });
      const [width, height] = [Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height))];
      if (width * height > MAX_PIXELS) throw new ToolError("too_large", `Page ${number} is too large to draw.`, { fix: "Choose a lower sharpness." });
      const [canvas, context] = makeCanvas(width, height, `Page ${number}`);
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport })
        .promise;
      // Painted into the picture itself, so what was under a box is gone from the pixels.
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
      context.fillStyle = "#000";
      for (const area of areas)
        if (area.page === number) {
          const [x, y] = [Math.floor(area.x * width), Math.floor(area.y * height)];
          context.fillRect(x, y, Math.ceil((area.x + area.w) * width) - x, Math.ceil((area.y + area.h) * height) - y);
        }
      const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
      const image = await out.embedJpg(await jpeg.arrayBuffer());
      const size: [number, number] = [viewport.width / scale, viewport.height / scale];
      out.addPage(size).drawImage(image, { x: 0, y: 0, width: size[0], height: size[1] });
      canvas.width = canvas.height = 0;
      page.cleanup();
    }
    progress(0.97, "Checking the result");
    const bytes = await out.save();
    await checkResult(bytes, pdf.numPages);
    const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
    return {
      kind: "file",
      file: { name: pdfName(file.name, "redacted"), blob, type: "application/pdf" },
      facts: [
        count(areas.length, "area") + " removed",
        "Every page is now a picture: no text, links, notes or hidden data remain",
        "Checked",
        ...(terms.length ? ["Words inside pictures or scans are not found, so look through every page"] : []),
        formatBytes(blob.size),
      ],
    };
  } finally {
    await task.destroy();
  }
};
