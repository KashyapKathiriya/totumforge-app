import { concatTransformationMatrix, PDFDocument, popGraphicsState, pushGraphicsState, rgb } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { openPdf } from "../../core/pdf";
import { MM, PAPER, pdfName, pdfResult, type Matrix } from "../../core/pdf-tools";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { bookletOrder } from "./order";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const source = await openPdf(file, { password: String(options.password), fix: "Type its password under More options." });
  const chosen = parsePages(String(options.pages), source.getPageCount(), file.name);
  if (chosen.length > 2000) throw new ToolError("too_large", "That is over 2,000 pages.", { fix: "Choose a page range." });
  const booklet = options.layout === "booklet";
  const per = booklet ? 2 : Number(options.layout);
  const slots = booklet ? bookletOrder(chosen.length).map((i) => (i === null ? null : chosen[i])) : chosen;
  const [columns, rows] = per === 2 ? [2, 1] : per === 4 ? [2, 2] : [3, 3];
  const [short, long] = PAPER[String(options.size)];
  const [width, height] = per === 2 ? [long, short] : [short, long];
  const margin = Number(options.margin) * MM;
  const cell = [(width - margin * (columns + 1)) / columns, (height - margin * (rows + 1)) / rows];

  const target = await PDFDocument.create();
  const pages = source.getPages();
  let sheet = target.addPage([width, height]);
  for (const [at, index] of slots.entries()) {
    signal.throwIfAborted();
    progress(at / slots.length, "Placing pages");
    if (at && at % per === 0) sheet = target.addPage([width, height]);
    if (index === null) continue;
    const page = pages[index];
    const { x, y, width: w, height: h } = page.getCropBox();
    const turn = ((page.getRotation().angle % 360) + 360) % 360;
    const [seenWidth, seenHeight] = turn % 180 ? [h, w] : [w, h];
    const scale = Math.min(cell[0] / seenWidth, cell[1] / seenHeight);
    const spot = at % per;
    const left = margin + (spot % columns) * (cell[0] + margin) + (cell[0] - seenWidth * scale) / 2;
    const bottom = height - (Math.floor(spot / columns) + 1) * (cell[1] + margin) + (cell[1] - seenHeight * scale) / 2;
    if (options.border)
      sheet.drawRectangle({
        x: left,
        y: bottom,
        width: seenWidth * scale,
        height: seenHeight * scale,
        borderWidth: 0.5,
        borderColor: rgb(0.6, 0.6, 0.6),
      });
    // A page without any drawing has nothing to embed.
    if (!page.node.Contents()) continue;
    const embedded = await target.embedPage(page, { left: x, bottom: y, right: x + w, top: y + h });
    const upright: Matrix =
      turn === 90 ? [0, -1, 1, 0, 0, w] : turn === 180 ? [-1, 0, 0, -1, w, h] : turn === 270 ? [0, 1, -1, 0, h, 0] : [1, 0, 0, 1, 0, 0];
    sheet.pushOperators(pushGraphicsState(), concatTransformationMatrix(scale, 0, 0, scale, left, bottom), concatTransformationMatrix(...upright));
    sheet.drawPage(embedded, { x: 0, y: 0 });
    sheet.pushOperators(popGraphicsState());
  }
  const facts = [`${count(chosen.length, "page")} on ${count(target.getPageCount(), "side")}`];
  if (booklet) facts.push("Print on both sides, flip on the short edge, then fold");
  facts.push("Links and form fields are not carried over");
  return pdfResult(target, pdfName(file.name, booklet ? "booklet" : `${per}-up`), facts);
};
