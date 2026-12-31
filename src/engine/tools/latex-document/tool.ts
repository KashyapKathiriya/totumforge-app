import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "latex-document",
  ref: "TXT-29",
  name: "LaTeX editor",
  description: "Write a LaTeX document, see it as you type and save it as a PDF",
  category: "text",
  aliases: ["tex", "latex document", "overleaf", "paper", "thesis", "tex to pdf"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
