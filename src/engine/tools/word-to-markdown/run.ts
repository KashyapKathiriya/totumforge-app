import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { blocksToHtml, blocksToMarkdown } from "../../core/html-blocks";
import { count, textOutput } from "../../core/text";
import { convertDocx } from "../../core/docx";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const { blocks, dropped, images } = await convertDocx(file, Boolean(options.images));
  const value = options.to === "html" ? blocksToHtml(blocks) : blocksToMarkdown(blocks);
  if (!value.trim())
    throw new ToolError("invalid_input", `${file.name} has no text or pictures to convert.`, { fix: "Add a document with content." });
  const facts = [options.to === "html" ? "HTML" : "Markdown"];
  if (images) facts.push(count(images, "picture"));
  if (dropped.size) facts.push(`Dropped: ${[...dropped].map(([what, n]) => `${n} × ${what}`).join(", ")}`);
  else facts.push("Nothing known was dropped");
  return textOutput(value, facts);
};
