/** Any document this project reads, told apart by what is inside it. */
import { marked } from "marked";
import { ToolError, type EngineFile } from "./contract";
import { convertDocx } from "./docx";
import { sniffFile } from "./files";
import { htmlToBlocks, type Block } from "./html-blocks";
import { openPackage } from "./ooxml";
import { bookBlocks, bookKind, readEbook } from "./read-ebook";
import { readEpubBlocks } from "./read-epub";
import { readOdt } from "./read-odt";
import { readPptx } from "./read-pptx";
import { readRtf } from "./read-rtf";

export const DOCUMENT_TYPES = ["application/zip", "text/plain"];
const FIX = "Add a .docx, .odt, .rtf, .pptx, .epub, .md, .html or .txt file. For PDFs, use PDF to Word.";
const LONGEST = 5 * 1024 ** 2;

export async function readDocument(file: EngineFile): Promise<{ blocks: Block[]; kind: string }> {
  // Books come first: a FictionBook is text far over the limit for plain files, and a comic is a ZIP.
  const book = await bookKind(file);
  if (book && book !== "epub") return { blocks: bookBlocks(await readEbook(file, book)), kind: book === "fb2" ? "FictionBook" : book === "mobi" ? "Kindle" : "Comic" };
  const type = await sniffFile(file.blob);
  if (type === "application/zip") {
    const pack = await openPackage(file, FIX);
    if (pack.has("word/document.xml")) return { blocks: (await convertDocx(file, true)).blocks, kind: "Word" };
    if (pack.has("ppt/presentation.xml")) return { blocks: await readPptx(file), kind: "PowerPoint" };
    if (pack.has("META-INF/container.xml")) return { blocks: await readEpubBlocks(file), kind: "EPUB" };
    if (pack.has("content.xml")) return { blocks: await readOdt(file), kind: "OpenDocument" };
  } else if (type === "text/plain") {
    if (file.blob.size > LONGEST) throw new ToolError("too_large", `${file.name} is over 5 MB.`, { fix: "Split it into smaller files." });
    const text = await file.blob.text();
    if (text.startsWith("{\\rtf")) return { blocks: readRtf(text, file.name), kind: "Rich Text" };
    if (/\.html?$/i.test(file.name) || /^\s*(<!doctype html|<html)/i.test(text)) return { blocks: htmlToBlocks(text), kind: "HTML" };
    if (/\.(md|markdown)$/i.test(file.name)) return { blocks: htmlToBlocks(marked.parse(text, { async: false, gfm: true })), kind: "Markdown" };
    const blocks: Block[] = text
      .split(/\r?\n\s*\r?\n/)
      .filter((part) => part.trim())
      .map((part) => ({
        type: "paragraph",
        quote: 0,
        spans: part
          .split(/\r?\n/)
          .flatMap((line, i) => (i ? [{ text: "\n" }, { text: line }] : [{ text: line }])),
      }));
    return { blocks, kind: "Plain text" };
  }
  throw new ToolError("unsupported_format", `${file.name} is not a document this tool reads.`, { fix: FIX });
}
