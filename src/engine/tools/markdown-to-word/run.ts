import { marked } from "marked";
import { ToolError, type RunTool } from "../../core/contract";
import { DOCX_TYPE, writeDocx } from "../../core/docx-write";
import { formatBytes } from "../../core/files";
import { htmlToBlocks, plainText } from "../../core/html-blocks";
import { PAPER } from "../../core/pdf-tools";

const LONGEST = 1_000_000;

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.text ?? "");
  if (!source.trim()) throw new ToolError("invalid_input", "There is no text yet.", { fix: "Type or paste some text." });
  if (source.length > LONGEST) throw new ToolError("too_large", "The text is over 1,000,000 characters.", { fix: "Make it in several parts." });
  const html = /^\s*(<!doctype html|<html|<body|<(h[1-6]|p|div|ul|ol|table|article|section)[\s>])/i.test(source);
  const blocks = htmlToBlocks(html ? source : marked.parse(source, { async: false, gfm: true, breaks: true }));
  if (!blocks.length) throw new ToolError("invalid_input", "There is nothing to write in this text.", { fix: "Add some words outside tags." });
  const title = blocks.find((block) => block.type === "heading");
  const name = (title?.type === "heading" ? plainText(title.spans) : "")
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 60);
  const blob = new Blob([writeDocx(blocks, { page: PAPER[String(options.size)] })], { type: DOCX_TYPE });
  return {
    kind: "file",
    file: { name: `${name || "document"}.docx`, blob, type: DOCX_TYPE },
    facts: [html ? "Read as HTML" : "Read as Markdown", formatBytes(blob.size)],
  };
};
