import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "office-extract-images",
  ref: "PDF-44",
  name: "Extract pictures from documents",
  description: "Save the pictures inside Word, PowerPoint, Excel or EPUB files",
  category: "pdf",
  aliases: ["extract images from word", "extract images from powerpoint", "get pictures from docx", "epub images"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "Documents", hint: "DOCX, PPTX, XLSX, ODT or EPUB files", accept: ["application/zip"], run: "each" }],
  options: [],
});
