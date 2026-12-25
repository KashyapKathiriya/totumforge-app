import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "latex-editor",
  ref: "TXT-18",
  name: "LaTeX equation editor",
  description: "Write an equation and save it as a picture",
  category: "text",
  aliases: ["latex", "math editor", "equation", "katex", "mathml", "formula"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
