import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { linesOf, type Line } from "../../core/pdf-lines";
import { readPdf } from "../../core/pdfjs";
import { count } from "../../core/text";
import { writeDocx, type Paragraph } from "./docx-write";
import { bodySize, paragraphsOf } from "./paragraphs";

const MOST = 500;
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const { task, pdf } = await readPdf(file, String(options.password), "Type its password under More options.");
  const pages: Line[][] = [];
  try {
    if (pdf.numPages > MOST) throw new ToolError("too_large", `${file.name} has over ${MOST} pages.`, { fix: "Split it first with Split PDF." });
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      progress((number - 1) / pdf.numPages, `Page ${number}`);
      const page = await pdf.getPage(number);
      pages.push(linesOf((await page.getTextContent()).items));
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  const body = bodySize(pages);
  const paragraphs: Paragraph[] = [];
  for (const lines of pages) {
    const found = paragraphsOf(lines, body);
    if (options.breaks && paragraphs.length && found.length) found[0].breakBefore = true;
    paragraphs.push(...found);
  }
  if (!paragraphs.length)
    throw new ToolError("invalid_input", `${file.name} has no text. It may be a scan.`, { fix: "Run OCR to searchable PDF on it first." });
  const blob = new Blob([writeDocx(paragraphs)], { type: TYPE });
  const words = paragraphs.reduce((sum, p) => sum + p.text.split(/\s+/).length, 0);
  const empty = pages.filter((lines) => !lines.length).length;
  const facts = [count(pdf.numPages, "page"), count(words, "word"), formatBytes(blob.size)];
  if (empty) facts.push(`${count(empty, "page")} without text left out`);
  return { kind: "file", file: { name: `${safeName(baseName(file.name))}.docx`, blob, type: TYPE }, facts };
};
