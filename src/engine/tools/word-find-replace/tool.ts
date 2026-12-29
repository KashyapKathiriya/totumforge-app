import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-find-replace",
  ref: "PDF-39",
  name: "Find and replace in documents",
  description: "Change words across Word, PowerPoint, Excel and ODT files",
  category: "pdf",
  aliases: ["find and replace in word", "replace text in docx", "edit word file", "edit powerpoint text", "bulk edit documents"],
  layout: "files",
  network: "none",
  manual: true,
  inputs: [
    { id: "files", kind: "files", label: "Documents", hint: "DOCX, PPTX, XLSX or ODT files", accept: ["application/zip"], run: "each" },
  ],
  options: [
    { id: "find", type: "text", label: "Find", default: "", placeholder: "Old words" },
    { id: "replace", type: "text", label: "Replace with", default: "", placeholder: "New words" },
    { id: "case", type: "switch", label: "Match capital letters", default: false },
    { id: "whole", type: "switch", label: "Whole words only", default: false },
  ],
  sampleOptions: { find: "oak", replace: "walnut" },
});
