import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-repair",
  ref: "PDF-24",
  name: "Repair PDF",
  description: "Rebuild a damaged PDF and see what was lost",
  category: "pdf",
  aliases: ["fix pdf", "corrupted pdf", "recover pdf", "damaged pdf", "broken pdf"],
  layout: "files",
  network: "none",
  limits: "Files up to 200 MB",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF files",
      hint: "Damaged PDF files",
      accept: ["application/pdf", "application/octet-stream", "text/plain"],
      run: "each",
    },
  ],
  options: [{ id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" }],
});
