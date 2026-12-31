/** Running text with headings, lists, tables and pictures: every word processor format. */
import { marked } from "marked";
import { ToolError, type EngineFile } from "../../core/contract";
import { writeDocx } from "../../core/docx-write";
import { blocksToHtml, blocksToMarkdown, blocksToText, htmlToBlocks, type Block } from "../../core/html-blocks";
import { layoutBlocks, loadSpareFonts } from "../../core/pdf-layout";
import { readContent } from "../../core/pdf-content";
import { structure } from "../../core/pdf-structure";
import { pdfBlob } from "../../core/pdf-tools";
import { writePptx } from "../../core/pptx-blocks";
import { readDocument } from "../../core/read-document";
import { writeRtf } from "../../core/write-rtf";
import { writeCbz, writeEpub, writeFb2, writeOdt } from "../../core/write-document";
import { count } from "../../core/text";
import { xmlText } from "../../core/xml-text";
import type { Settings } from "../hubs";

export async function read(file: EngineFile, from: string, settings: Settings): Promise<Block[]> {
  if (from === "pdf") {
    const { pages } = await readContent(file, {
      password: settings.password,
      fix: "Type its password under More options.",
      pictures: true,
      signal: settings.signal,
      progress: settings.progress,
    });
    const blocks = structure(pages, false);
    if (!blocks.length) throw new ToolError("invalid_input", `${file.name} has no text. It may be a scan.`, { fix: "Run OCR to searchable PDF on it first." });
    return blocks;
  }
  // The name is not always right about a text file, so the chosen format decides for these.
  if (from === "markdown") return htmlToBlocks(marked.parse(await file.blob.text(), { async: false, gfm: true }));
  if (from === "html") return htmlToBlocks(await file.blob.text());
  return (await readDocument(from === "text" ? { ...file, name: "text.txt" } : file)).blocks;
}

export async function write(blocks: Block[], to: string, title: string, settings: Settings): Promise<BlobPart> {
  if (to === "word") return writeDocx(blocks);
  if (to === "odt") return writeOdt(blocks);
  if (to === "epub") return writeEpub(blocks, title);
  if (to === "fb2") return writeFb2(blocks, title);
  if (to === "cbz") return writeCbz(blocks);
  if (to === "rtf") return writeRtf(blocks);
  if (to === "powerpoint") return writePptx(blocks, title);
  if (to === "markdown") return `${blocksToMarkdown(blocks).trim()}\n`;
  if (to === "html") return `<!doctype html>\n<meta charset="utf-8">\n<title>${xmlText(title)}</title>\n${blocksToHtml(blocks)}\n`;
  if (to === "text") return `${blocksToText(blocks)}\n`;
  const { pdf, unknown, skippedImages } = await layoutBlocks(blocks, { size: settings.paper, margin: 56, font: "serif", fontSize: 11, signal: settings.signal });
  settings.notes.add(count(pdf.getPageCount(), "page"));
  if (skippedImages) settings.notes.add(`${count(skippedImages, "picture")} left out`);
  if (unknown.size) settings.notes.add(`${count(unknown.size, "letter")} the PDF fonts lack shown as ?`);
  return pdfBlob(pdf);
}

export const load = loadSpareFonts;
