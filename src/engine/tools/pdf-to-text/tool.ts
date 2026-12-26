import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-to-text",
  ref: "PDF-07",
  name: "PDF to text",
  description: "Get the text of a PDF in reading order",
  category: "pdf",
  aliases: ["extract text from pdf", "pdf to txt", "copy pdf text", "read pdf"],
  layout: "files",
  network: "none",
  limits: "Up to 2,000 pages at a time",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "order",
      type: "choice",
      label: "Order",
      default: "layout",
      choices: [
        { value: "layout", label: "As read on the page" },
        { value: "stored", label: "As stored in the file" },
      ],
    },
    { id: "markers", type: "switch", label: "Mark where pages start", default: true },
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
