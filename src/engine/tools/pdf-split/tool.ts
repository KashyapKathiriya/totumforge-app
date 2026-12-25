import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-split",
  ref: "PDF-02",
  name: "Split PDF",
  description: "Cut a PDF into parts by page, bookmark or size",
  category: "pdf",
  aliases: ["separate pdf", "extract pages", "pdf pages", "cut pdf", "break pdf"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "by",
      type: "choice",
      label: "Split by",
      default: "every",
      choices: [
        { value: "every", label: "Number of pages" },
        { value: "ranges", label: "Page ranges" },
        { value: "bookmarks", label: "Bookmarks" },
        { value: "size", label: "File size" },
      ],
    },
    { id: "every", type: "range", label: "Pages in each part", default: 1, min: 1, max: 1000, typed: true, when: { option: "by", is: ["every"] } },
    {
      id: "ranges",
      type: "text",
      label: "Ranges",
      default: "",
      placeholder: "1-3, 4-6, 9-",
      when: { option: "by", is: ["ranges"] },
      hint: "Each range becomes one file",
    },
    { id: "size", type: "range", label: "Largest part", default: 5, min: 1, max: 500, unit: "MB", typed: true, when: { option: "by", is: ["size"] } },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
