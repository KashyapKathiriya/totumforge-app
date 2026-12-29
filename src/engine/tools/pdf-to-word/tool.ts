import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-to-word",
  ref: "PDF-33",
  name: "PDF to Word",
  description: "Turn a PDF into an editable Word document",
  category: "pdf",
  aliases: ["pdf to docx", "pdf to doc", "convert pdf to word", "edit pdf in word"],
  layout: "files",
  network: "none",
  limits: "The layout is worked out from where things stand, so check complex pages. Scans need OCR first",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "breaks", type: "switch", label: "Start each PDF page on a new page", default: true },
    { id: "pictures", type: "switch", label: "Keep pictures", default: true },
    {
      id: "password",
      type: "text",
      label: "Password",
      default: "",
      secret: true,
      advanced: true,
      hint: "For locked files",
    },
  ],
});
