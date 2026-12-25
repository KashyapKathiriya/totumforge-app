import { degrees, PDFDocument, type PDFPage } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { openPdf } from "../../core/pdf";
import { copyInOrder, pdfName, pdfResult } from "../../core/pdf-tools";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";

const MOST = 5000;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (!files.length) throw new ToolError("invalid_input", "There is no PDF yet.", { fix: "Add a PDF file." });
  const open = (file: FileItem, i: number) =>
    openPdf(file, { password: file.fields?.password, file: i, fix: "Type its password in the list, then run again." });
  const [first, ...others] = files;
  const source = await open(first, 0);
  const total = source.getPageCount();
  // Every page number in the options means a page of the first file as it was.
  const pick = (id: string) => (String(options[id]).trim() ? parsePages(String(options[id]), total, first.name) : []);

  const order = parsePages(String(options.order), total, first.name);
  const remove = new Set(pick("delete"));
  const double = new Set(pick("duplicate"));
  const turn = new Set(String(options.rotate).trim() ? pick("rotate") : []);
  const blanks = new Set(pick("blank"));
  // Numbers past the end mean "at the end".
  const after = Math.min(Number(options.insertAt), total + 1);

  const plan = order.filter((page) => !remove.has(page)).flatMap((page) => (double.has(page) ? [page, page] : [page]));
  if (plan.length > MOST) throw new ToolError("too_large", `The result would have over ${MOST} pages.`, { fix: "List fewer pages." });

  const target = await PDFDocument.create();
  const copies = await copyInOrder(target, source, plan);
  const extra: PDFPage[] = [];
  for (const [i, file] of others.entries()) {
    signal.throwIfAborted();
    progress((i + 1) / files.length, `Adding ${file.name}`);
    const other = await open(file, i + 1);
    const indices = parsePages(file.fields?.pages ?? "", other.getPageCount(), file.name, i + 1);
    extra.push(...(await copyInOrder(target, other, indices)));
  }

  let added = false;
  const insert = () => {
    if (added) return;
    added = true;
    for (const page of extra) target.addPage(page);
  };
  if (extra.length && after === 0) insert();
  copies.forEach((page, i) => {
    const index = plan[i];
    if (turn.has(index)) page.setRotation(degrees((page.getRotation().angle + Number(options.angle)) % 360));
    target.addPage(page);
    const last = plan.lastIndexOf(index) === i;
    if (blanks.has(index) && last) {
      const { width, height } = page.getSize();
      target.addPage([width, height]).setRotation(page.getRotation());
    }
    if (extra.length && after === index + 1 && last) insert();
  });
  // Also when no place was chosen, or the chosen page was deleted.
  insert();
  if (!target.getPageCount()) throw new ToolError("invalid_input", "No pages are left.", { fix: "Delete fewer pages." });
  signal.throwIfAborted();
  return pdfResult(target, pdfName(first.name, "organized"), [count(target.getPageCount(), "page"), `${count(total, "page")} before`]);
};
