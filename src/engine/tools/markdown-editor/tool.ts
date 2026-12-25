import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "markdown-editor",
  ref: "TXT-15",
  name: "Markdown editor",
  description: "Write Markdown with a live preview and export HTML",
  category: "text",
  aliases: ["markdown preview", "md editor", "readme", "markdown to html", "live preview"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
