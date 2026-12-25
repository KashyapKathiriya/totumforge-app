import { marked } from "marked";
import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { parseHtml } from "./html";
import { blocks } from "./write";

const MOST = 500_000;
/** Text that starts with a tag is read as HTML rather than Markdown. */
const LOOKS_LIKE_HTML = /^\s*<(!doctype|!--|\/?[a-z][a-z\d-]*[\s/>])/i;

function toHtml(source: string, breaks: boolean): string {
  try {
    return (marked.parse(source, { async: false, gfm: true, breaks }) as string).trimEnd();
  } catch (error) {
    throw new ToolError("invalid_input", "This Markdown could not be read.", {
      fix: "Look for very deeply nested lists or quotes, and flatten them.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.text ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n");
  if (!source.trim()) throw new ToolError("invalid_input", "There is nothing to convert.", { fix: "Paste some Markdown or HTML." });
  if (source.length > MOST) throw new ToolError("too_large", "This tool takes up to 500,000 characters.", { fix: "Convert the document in parts." });

  let value: string;
  if (options.to === "html") value = toHtml(source, Boolean(options.breaks));
  else {
    const isHtml = options.to === "markdown" || LOOKS_LIKE_HTML.test(source);
    const tree = parseHtml(isHtml ? source : toHtml(source, Boolean(options.breaks)));
    value = blocks(tree.children, { markdown: options.to === "markdown", links: Boolean(options.links) }).join("\n\n");
  }
  return { ...textOutput(value, [count([...value].length, "character")]), wrap: true };
};
