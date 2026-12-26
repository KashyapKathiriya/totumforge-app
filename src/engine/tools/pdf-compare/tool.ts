import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-compare",
  ref: "PDF-21",
  name: "Compare PDFs",
  description: "See what changed in the text or look of two PDFs",
  category: "pdf",
  aliases: ["pdf diff", "diff pdf", "pdf differences", "compare documents"],
  layout: "view",
  network: "none",
  limits: "Up to 60,000 lines of text, or 100 pages compared as pictures",
  inputs: [],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Compare",
      default: "text",
      choices: [
        { value: "text", label: "Text" },
        { value: "pictures", label: "Look" },
      ],
    },
  ],
});
