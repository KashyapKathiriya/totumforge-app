import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-compare",
  ref: "PDF-42",
  name: "Compare documents",
  description: "Mark what changed between two Word or text documents",
  category: "pdf",
  aliases: ["compare word documents", "docx compare", "redline", "track changes between versions", "compare contracts"],
  layout: "files",
  network: "none",
  limits: "Compares the words, not the look. Add the old version first, then the new one",
  manual: true,
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Old and new version",
      hint: "DOCX, ODT, RTF, Markdown or text",
      accept: ["application/zip", "text/plain"],
      run: "together",
      min: 2,
    },
  ],
  options: [],
});
