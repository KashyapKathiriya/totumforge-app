import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { blocksToHtml, blocksToMarkdown } from "../../core/html-blocks";
import { readContent } from "../../core/pdf-content";
import { structure } from "../../core/pdf-structure";
import { count } from "../../core/text";
import { xmlText } from "../../core/xml-text";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const { pages } = await readContent(file, {
    password: String(options.password),
    fix: "Type its password under More options.",
    pictures: Boolean(options.pictures),
    signal,
    progress,
  });
  const blocks = structure(pages, false);
  if (!blocks.length)
    throw new ToolError("invalid_input", `${file.name} has no text. It may be a scan.`, { fix: "Run OCR to searchable PDF on it first." });
  const html = options.to === "html";
  const base = safeName(baseName(file.name));
  const value = html
    ? `<!doctype html>\n<meta charset="utf-8">\n<title>${xmlText(base)}</title>\n${blocksToHtml(blocks)}\n`
    : `${blocksToMarkdown(blocks).trim()}\n`;
  const type = html ? "text/html" : "text/markdown";
  return {
    kind: "file",
    file: { name: `${base}.${html ? "html" : "md"}`, blob: new Blob([value], { type }), type },
    facts: [count(pages.length, "page"), html ? "HTML" : "Markdown"],
  };
};
