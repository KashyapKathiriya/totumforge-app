import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import type { FileItem, RunTool } from "../../core/contract";
import { MM, PAPER, openForEditing, pageView, pdfName, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const source = await openForEditing(file, { password: String(file.fields?.password ?? ""), fix: "Type its password beside the file." });
  const out = await PDFDocument.create();
  const paper = PAPER[String(options.paper)];
  const margin = Number(options.margin) * MM;
  for (const page of source.getPages()) {
    signal.throwIfAborted();
    const view = pageView(page);
    // A wide page goes onto paper that is turned the same way.
    const [width, height] = view.width > view.height ? [paper[1], paper[0]] : paper;
    const scale = Math.min((width - margin * 2) / view.width, (height - margin * 2) / view.height);
    const sheet = out.addPage([width, height]);
    if (!page.node.Contents()) continue;
    const [a, b, c, d, e, f] = view.matrix;
    const box = page.getCropBox();
    // The matrix that shows the page is turned around, so that the page lands upright.
    const embedded = await out.embedPage(page, { left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height }, [
      a,
      c,
      b,
      d,
      -(a * e + b * f),
      -(c * e + d * f),
    ]);
    sheet.drawPage(embedded, {
      x: (width - view.width * scale) / 2,
      y: (height - view.height * scale) / 2,
      xScale: scale,
      yScale: scale,
      rotate: degrees(0),
    });
  }
  return pdfResult(out, pdfName(file.name, String(options.paper)), [count(out.getPageCount(), "page")]);
};
