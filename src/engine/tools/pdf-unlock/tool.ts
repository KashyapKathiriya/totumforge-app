import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-unlock",
  ref: "PDF-10",
  name: "Unlock PDF",
  description: "Remove the password from a PDF when you know it",
  category: "pdf",
  aliases: ["remove password", "decrypt pdf", "unprotect pdf", "pdf password"],
  layout: "files",
  network: "none",
  sensitive: true,
  manual: true,
  sampleOptions: { password: "clamp" },
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "Locked PDF files", accept: ["application/pdf"], run: "each" }],
  options: [{ id: "password", type: "text", label: "Password", default: "", secret: true }],
});
