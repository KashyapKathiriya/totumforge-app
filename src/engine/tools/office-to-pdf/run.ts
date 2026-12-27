import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { openPackage } from "../../core/ooxml";
import { layoutBlocks, loadSpareFonts } from "../../core/pdf-layout";
import { PAPER, pdfBlob } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { readWorkbook } from "./excel";
import { drawSlides } from "./slides";

const FIX = "Add an .xlsx or .pptx file. Older .xls and .ppt files must be saved in the newer format first.";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const pack = await openPackage(file, FIX);
  progress(0.1, "Reading");
  let pdf, unknown: Set<string>, lost: string[], kind: string;
  if (pack.has("ppt/presentation.xml")) {
    kind = "slide";
    ({ pdf, unknown, lost } = await drawSlides(pack, file.name, signal));
  } else if (pack.has("xl/workbook.xml")) {
    kind = "page";
    const book = await readWorkbook(pack, file.name);
    if (!book.blocks.length) throw new ToolError("invalid_input", `${file.name} has no visible sheets.`, { fix: "Unhide a sheet first." });
    const [w, h] = PAPER[String(options.size)];
    const wide = options.turn === "landscape" || (options.turn === "auto" && book.columns > 6);
    ({ pdf, unknown } = await layoutBlocks(book.blocks, { size: wide ? [h, w] : [w, h], margin: 36, font: "sans", fontSize: 10, signal }));
    lost = book.lost;
  } else throw new ToolError("unsupported_format", `${file.name} is not an Excel or PowerPoint file.`, { fix: FIX });

  const blob = await pdfBlob(pdf);
  const facts = [count(pdf.getPageCount(), kind), formatBytes(blob.size), `Not carried over: ${lost.join(", ")}`];
  if (unknown.size) facts.push(`${count(unknown.size, "letter")} the PDF fonts lack shown as ?`);
  return { kind: "file", file: { name: `${safeName(baseName(file.name))}.pdf`, blob, type: "application/pdf" }, facts };
};

export const load = loadSpareFonts;
