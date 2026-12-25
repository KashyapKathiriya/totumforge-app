import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { copyInOrder, pdfName, pdfPart, pdfResult } from "../../core/pdf-tools";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const source = await openPdf(file, { password: String(options.password), fix: "Type its password under More options." });
  const total = source.getPageCount();
  if (!String(options.pages).trim())
    throw new ToolError("invalid_input", "No pages are chosen.", { fix: `Write pages like 1-3, 8. This file has ${count(total, "page")}.` });
  let pages = parsePages(String(options.pages), total, file.name);
  if (options.mode === "remove") {
    const out = new Set(pages);
    pages = Array.from({ length: total }, (_, i) => i).filter((i) => !out.has(i));
  }
  if (!pages.length) throw new ToolError("invalid_input", "No pages are left.", { fix: "Remove fewer pages." });
  if (pages.length > 5000) throw new ToolError("too_large", "That is over 5,000 pages.", { fix: "Choose fewer pages." });

  if (!options.separate) {
    const target = await PDFDocument.create();
    for (const page of await copyInOrder(target, source, pages)) target.addPage(page);
    signal.throwIfAborted();
    return pdfResult(target, pdfName(file.name, "pages"), [`${count(pages.length, "page")} of ${total}`]);
  }
  const parts: EngineFile[] = [];
  for (const [i, index] of [...new Set(pages)].entries()) {
    signal.throwIfAborted();
    progress(i / pages.length, `Page ${index + 1}`);
    const target = await PDFDocument.create();
    for (const page of await target.copyPages(source, [index])) target.addPage(page);
    parts.push(await pdfPart(target, pdfName(file.name, `page ${index + 1}`)));
  }
  return packFiles(parts, `${safeName(baseName(file.name))} pages`, [`${count(parts.length, "file")} from ${count(total, "page")}`]);
};
