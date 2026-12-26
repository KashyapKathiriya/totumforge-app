import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-extract-pages",
  ref: "PDF-05",
  name: "Extract PDF pages",
  description: "Save chosen pages as a new PDF, or remove them",
  category: "pdf",
  aliases: ["extract pages", "pick pages", "remove pages", "save pages", "pdf page range"],
  layout: "files",
  network: "none",
  limits: "Up to 5,000 pages in a result",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "pages", type: "text", label: "Pages", default: "1", placeholder: "1-3, 8, 12-" },
    {
      id: "mode",
      type: "choice",
      label: "These pages",
      default: "keep",
      choices: [
        { value: "keep", label: "Keep them" },
        { value: "remove", label: "Remove them" },
      ],
    },
    { id: "separate", type: "switch", label: "One file for each page", default: false },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
