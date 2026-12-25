import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-extract-images",
  ref: "PDF-20",
  name: "Extract PDF images",
  description: "Save the pictures inside a PDF",
  category: "pdf",
  aliases: ["get images from pdf", "pdf photos", "extract pictures", "rip images"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "min", type: "range", label: "Smallest side", default: 32, min: 1, max: 5000, unit: "px", typed: true, hint: "Skips tiny decorations" },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
