import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-redact",
  ref: "PDF-16",
  name: "Redact PDF",
  description: "Black out text and areas so they are truly gone",
  category: "pdf",
  aliases: ["redaction", "black out pdf", "remove text from pdf", "hide information", "censor pdf", "edit pdf"],
  layout: "view",
  network: "none",
  limits: "Up to 300 pages",
  inputs: [],
  options: [
    { id: "action", type: "text", label: "Step", default: "redact" },
    { id: "terms", type: "text", label: "Words to remove", default: "" },
    { id: "areas", type: "text", label: "Areas", default: "" },
    {
      id: "dpi",
      type: "choice",
      label: "Sharpness",
      default: "200",
      choices: [
        { value: "150", label: "150 DPI" },
        { value: "200", label: "200 DPI" },
        { value: "300", label: "300 DPI" },
      ],
    },
    { id: "password", type: "text", label: "Password", default: "", secret: true },
  ],
});
