import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { convertDocx } from "../../core/docx";
import { baseName, formatBytes, safeName } from "../../core/files";
import { layoutBlocks, loadSpareFonts } from "../../core/pdf-layout";
import { PAPER, pdfBlob } from "../../core/pdf-tools";
import { count } from "../../core/text";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  progress(0.1, "Reading");
  const { blocks, dropped } = await convertDocx(file, true);
  if (!blocks.length) throw new ToolError("invalid_input", `${file.name} has no text or pictures to convert.`, { fix: "Add a document with content." });
  progress(0.5, "Setting pages");
  const { pdf, unknown, skippedImages } = await layoutBlocks(blocks, {
    size: PAPER[String(options.size)],
    margin: Number(options.margin),
    font: options.font === "sans" ? "sans" : "serif",
    fontSize: Number(options.text),
    signal,
  });
  const blob = await pdfBlob(pdf);
  const facts = [count(pdf.getPageCount(), "page"), formatBytes(blob.size)];
  if (skippedImages) facts.push(`${count(skippedImages, "picture")} left out: only PNG and JPEG fit in a PDF`);
  if (dropped.size) facts.push(`Not carried over: ${[...dropped].map(([what, n]) => `${n} × ${what}`).join(", ")}`);
  if (unknown.size) facts.push(`${count(unknown.size, "letter")} the PDF fonts lack shown as ?`);
  return { kind: "file", file: { name: `${safeName(baseName(file.name))}.pdf`, blob, type: "application/pdf" }, facts };
};

export const load = loadSpareFonts;
