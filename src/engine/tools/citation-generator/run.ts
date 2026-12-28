import { ToolError, type RunTool } from "../../core/contract";
import { textOutput } from "../../core/text";
import { cite } from "./cite";

export const run: RunTool = (_, options) => {
  const title = String(options.title).trim();
  if (!title) throw new ToolError("invalid_input", "A title is needed.", { fix: "Type the title of the book or page." });
  const web = options.kind === "web";
  const value = cite(options.style === "mla" ? "mla" : "apa", {
    web,
    authors: String(options.authors),
    title,
    source: String(options.source).trim(),
    date: String(options.date).trim(),
    url: web ? String(options.url).trim() : "",
  });
  const italic = web && options.style === "mla" ? "website name" : "title";
  return { ...textOutput(value, [`Set the ${italic} in italics`]), wrap: true };
};
