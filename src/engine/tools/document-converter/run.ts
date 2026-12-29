import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { DOCX_TYPE, writeDocx } from "../../core/docx-write";
import { baseName, formatBytes, safeName } from "../../core/files";
import { blocksToHtml, blocksToMarkdown, blocksToText } from "../../core/html-blocks";
import { layoutBlocks, loadSpareFonts } from "../../core/pdf-layout";
import { PAPER, pdfBlob } from "../../core/pdf-tools";
import { readDocument } from "../../core/read-document";
import { count } from "../../core/text";
import { writeEpub, writeOdt } from "../../core/write-document";
import { xmlText } from "../../core/xml-text";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  progress(0.1, "Reading");
  const { blocks, kind } = await readDocument(file);
  if (!blocks.some((block) => block.type !== "page"))
    throw new ToolError("invalid_input", `${file.name} has nothing to convert.`, { fix: "Add a document with content." });
  signal.throwIfAborted();
  progress(0.5, "Writing");
  const base = safeName(baseName(file.name));
  const facts = [`From ${kind}`];
  let extension = String(options.to);
  let type: string;
  let body: BlobPart;
  if (extension === "docx") {
    type = DOCX_TYPE;
    body = writeDocx(blocks);
  } else if (extension === "odt") {
    type = "application/vnd.oasis.opendocument.text";
    body = writeOdt(blocks);
  } else if (extension === "epub") {
    type = "application/epub+zip";
    body = writeEpub(blocks, base);
  } else if (extension === "pdf") {
    const { pdf, unknown, skippedImages } = await layoutBlocks(blocks, { size: PAPER.a4, margin: 56, font: "serif", fontSize: 11, signal });
    facts.push(count(pdf.getPageCount(), "page"));
    if (skippedImages) facts.push(`${count(skippedImages, "picture")} left out`);
    if (unknown.size) facts.push(`${count(unknown.size, "letter")} the PDF fonts lack shown as ?`);
    type = "application/pdf";
    body = await pdfBlob(pdf);
  } else if (extension === "markdown") {
    extension = "md";
    type = "text/markdown";
    body = blocksToMarkdown(blocks);
  } else if (extension === "html") {
    type = "text/html";
    body = `<!doctype html>\n<meta charset="utf-8">\n<title>${xmlText(base)}</title>\n${blocksToHtml(blocks)}\n`;
  } else {
    extension = "txt";
    type = "text/plain";
    body = `${blocksToText(blocks)}\n`;
  }
  const blob = new Blob([body], { type });
  facts.push(formatBytes(blob.size));
  return { kind: "file", file: { name: `${base}.${extension}`, blob, type }, facts };
};

export const load = loadSpareFonts;
