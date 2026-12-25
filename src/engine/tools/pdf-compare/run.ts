import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas } from "../../core/image";
import { linesOf } from "../../core/pdf-lines";
import { readPdf } from "../../core/pdfjs";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { markChanges } from "./pixels";
import { compareLines } from "./text";

const FIX = "Unlock it with Unlock PDF first.";
type Source = Awaited<ReturnType<typeof readPdf>>["pdf"];

async function textLines(pdf: Source, signal: AbortSignal) {
  const lines: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    signal.throwIfAborted();
    const content = await (await pdf.getPage(number)).getTextContent();
    lines.push(`--- Page ${number} ---`, ...linesOf(content.items).map((line) => line.text));
    if (lines.length > 60_000)
      throw new ToolError("too_large", "These documents have more than 60,000 lines.", { fix: "Compare a few pages at a time." });
  }
  return lines;
}

/** Draws a page on white at a given canvas size. A page that is missing stays white. */
async function draw(pdf: Source, number: number, width: number, height: number) {
  const [canvas, context] = makeCanvas(width, height, `Page ${number}`);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  if (number <= pdf.numPages) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 1.25 });
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport })
      .promise;
  }
  return { canvas, context };
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = (inputs.files ?? []) as FileItem[];
  if (files.length !== 2) throw new ToolError("invalid_input", "Two PDF files are needed.", { fix: "Add the old file and then the new one." });
  const open = (file: EngineFile) => readPdf(file, "", FIX);
  const first = await open(files[0]);
  try {
    const second = await open(files[1]);
    try {
      const [a, b] = [first.pdf, second.pdf];
      if (options.mode !== "pictures") {
        const out = compareLines(await textLines(a, signal), await textLines(b, signal), [files[0].name, files[1].name]);
        if (a.numPages !== b.numPages) out.facts.push(`${a.numPages} and ${b.numPages} pages`);
        // Page markers alone mean there was no text to compare.
        if (!out.rows.some((row) => row.type !== "skipped" && !/^--- Page \d+ ---$/.test((row.left ?? row.right)!.parts.map((p) => p.text).join(""))))
          if (!out.patch.includes("@@")) out.facts.push("No text found: compare them as pictures");
        return out;
      }
      if (typeof OffscreenCanvas !== "function")
        throw new ToolError("browser_unsupported", "This browser cannot draw pages in the background.", { fix: "Compare the text instead." });
      const pages = Math.max(a.numPages, b.numPages);
      if (pages > 100)
        throw new ToolError("too_large", "Picture comparison takes at most 100 pages.", { fix: "Compare the text, or split the files." });
      const results: EngineFile[] = [];
      let differ = 0;
      for (let number = 1; number <= pages; number++) {
        signal.throwIfAborted();
        progress((number - 1) / pages, `Page ${number} of ${pages}`);
        let [width, height] = [1, 1];
        for (const pdf of [a, b])
          if (number <= pdf.numPages) {
            const view = (await pdf.getPage(number)).getViewport({ scale: 1.25 });
            [width, height] = [Math.max(width, Math.round(view.width)), Math.max(height, Math.round(view.height))];
          }
        if (width * height > 30_000_000)
          throw new ToolError("too_large", `Page ${number} is too large to draw.`, { fix: "Compare the text instead." });
        const [old, fresh] = [await draw(a, number, width, height), await draw(b, number, width, height)];
        const before = old.context.getImageData(0, 0, width, height);
        const after = fresh.context.getImageData(0, 0, width, height);
        const changed = markChanges(before.data, after.data);
        if (!changed) continue;
        differ++;
        fresh.context.putImageData(after, 0, 0);
        results.push({
          name: `page ${String(number).padStart(3, "0")} changes.png`,
          blob: await fresh.canvas.convertToBlob({ type: "image/png" }),
          type: "image/png",
        });
      }
      if (!results.length) return { kind: "diff", rows: [], view: "split", patch: "", facts: [`All ${count(pages, "page")} look the same`] };
      return packFiles(results, "pdf changes", [`${differ} of ${count(pages, "page")} look different`, "Changes are red"]);
    } finally {
      await second.task.destroy();
    }
  } finally {
    await first.task.destroy();
  }
};
