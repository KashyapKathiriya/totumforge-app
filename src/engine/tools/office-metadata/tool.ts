import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "office-metadata",
  ref: "PDF-43",
  name: "Clean document metadata",
  description: "Remove author names, comments and edit history from Office files",
  category: "pdf",
  aliases: ["remove metadata from word", "remove comments from word", "accept all track changes", "remove author from docx", "sanitize document"],
  layout: "files",
  network: "none",
  limits: "Cleans properties, comments and tracked changes. Names typed into the text itself stay",
  inputs: [{ id: "files", kind: "files", label: "Documents", hint: "DOCX, PPTX, XLSX or ODT files", accept: ["application/zip"], run: "each" }],
  options: [
    { id: "comments", type: "switch", label: "Remove comments", default: true },
    { id: "changes", type: "switch", label: "Accept tracked changes", default: true },
  ],
});
