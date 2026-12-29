import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-to-powerpoint",
  ref: "PDF-36",
  name: "PDF to PowerPoint",
  description: "Turn PDF pages into slides you can edit",
  category: "pdf",
  aliases: ["pdf to ppt", "pdf to pptx", "pdf to slides", "edit pdf in powerpoint"],
  layout: "files",
  network: "none",
  limits: "Text and pictures keep their places. Drawn shapes, lines and colors are left out. Scans come across as pictures",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "pictures", type: "switch", label: "Keep pictures", default: true },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "For locked files" },
  ],
});
