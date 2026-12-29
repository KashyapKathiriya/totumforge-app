import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-merge",
  ref: "PDF-41",
  name: "Merge Word files",
  description: "Join several .docx files into one, in your order",
  category: "pdf",
  aliases: ["merge word documents", "combine docx", "join word files"],
  layout: "files",
  network: "none",
  limits: "Headers, footers, page setup and same-named styles come from the first file. Footnotes and comments of the others are left out",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "Word files", hint: "Word .docx files", accept: ["application/zip"], run: "together", min: 2 }],
  options: [{ id: "breaks", type: "switch", label: "Start each file on a new page", default: true }],
});
