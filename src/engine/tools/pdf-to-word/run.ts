import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { DOCX_TYPE, writeDocx } from "../../core/docx-write";
import { baseName, formatBytes, safeName } from "../../core/files";
import { readContent } from "../../core/pdf-content";
import { structure } from "../../core/pdf-structure";
import { count } from "../../core/text";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const { pages, skipped } = await readContent(file, {
    password: String(options.password),
    fix: "Type its password under More options.",
    pictures: Boolean(options.pictures),
    signal,
    progress,
  });
  if (!pages.some((page) => page.runs.length || page.pictures.length))
    throw new ToolError("invalid_input", `${file.name} has no text or pictures. It may be empty.`, { fix: "Add a PDF with something on its pages." });
  const blocks = structure(pages, Boolean(options.breaks));
  const blob = new Blob([writeDocx(blocks, { page: [pages[0].width, pages[0].height] })], { type: DOCX_TYPE });
  const tables = blocks.filter((block) => block.type === "table").length;
  const pictures = blocks.filter((block) => block.type === "image").length;
  const facts = [count(pages.length, "page"), formatBytes(blob.size)];
  if (tables) facts.push(count(tables, "table"));
  if (pictures) facts.push(count(pictures, "picture"));
  if (skipped) facts.push(`${count(skipped, "picture")} could not be carried over`);
  if (!pages.some((page) => page.runs.length)) facts.push("No text found: run OCR first to edit a scan");
  return { kind: "file", file: { name: `${safeName(baseName(file.name))}.docx`, blob, type: DOCX_TYPE }, facts };
};
