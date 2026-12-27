import { marked } from "marked";
import { ToolError, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { htmlToBlocks, type Block } from "../../core/html-blocks";
import { layoutBlocks, loadSpareFonts } from "../../core/pdf-layout";
import { MM, PAPER, pdfBlob } from "../../core/pdf-tools";
import { count } from "../../core/text";

const LONGEST = 1_000_000;

const isHtml = (text: string) => /^\s*(<!doctype html|<html|<body|<(h[1-6]|p|div|ul|ol|table|article|section)[\s>])/i.test(text);

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const source = String(inputs.text ?? "");
  if (!source.trim()) throw new ToolError("invalid_input", "There is no text yet.", { fix: "Type or paste Markdown or HTML." });
  if (source.length > LONGEST) throw new ToolError("too_large", "The text is over 1,000,000 characters.", { fix: "Make it in several parts." });
  const html = options.read === "html" || (options.read === "auto" && isHtml(source));
  const blocks: Block[] = htmlToBlocks(html ? source : marked.parse(source, { async: false, gfm: true })).map((block) =>
    // A line that only says \newpage starts a new page.
    block.type === "paragraph" && block.spans.map((span) => span.text).join("") === "\\newpage" ? { type: "page" } : block,
  );
  if (!blocks.length) throw new ToolError("invalid_input", "There is nothing to print in this text.", { fix: "Add some words outside tags." });

  progress(0.2, "Setting pages");
  const [w, h] = PAPER[String(options.size)];
  const { pdf, unknown, skippedImages } = await layoutBlocks(blocks, {
    size: options.turn === "landscape" ? [h, w] : [w, h],
    margin: Number(options.margin) * MM,
    font: options.font === "serif" ? "serif" : "sans",
    fontSize: Number(options.points),
    signal,
  });
  if (unknown.size)
    throw new ToolError("invalid_input", `The PDF fonts here cannot write ${[...unknown].slice(0, 8).join(" ")}.`, {
      fix: "Remove these letters, or print the page from your browser, which can use any font.",
    });
  const title = blocks.find((block) => block.type === "heading");
  const name = title?.type === "heading" ? title.spans.map((span) => span.text).join("") : "";
  if (name) pdf.setTitle(name);
  const blob = await pdfBlob(pdf);
  const facts = [count(pdf.getPageCount(), "page"), html ? "Read as HTML" : "Read as Markdown", formatBytes(blob.size)];
  if (skippedImages) facts.push(`${count(skippedImages, "picture")} left out`);
  const file =
    name
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .trim()
      .slice(0, 60) || "document";
  return { kind: "file", file: { name: `${file}.pdf`, blob, type: "application/pdf" }, facts };
};

export const load = loadSpareFonts;
