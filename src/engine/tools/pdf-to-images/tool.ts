import { defineTool } from "../../core/contract";
import { IMAGE_FORMATS } from "../../core/formats";

export default defineTool({
  slug: "pdf-to-images",
  ref: "PDF-03",
  name: "PDF to images",
  description: "Turn PDF pages into PNG, JPEG or WebP pictures",
  category: "pdf",
  aliases: ["pdf to jpg", "pdf to png", "pdf to picture", "convert pdf", "page to image"],
  layout: "files",
  network: "none",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "format", type: "choice", label: "Save as", default: "png", choices: IMAGE_FORMATS },
    { id: "quality", type: "range", label: "Quality", default: 85, min: 10, max: 100, unit: "%", when: { option: "format", is: ["webp", "jpeg"] } },
    {
      id: "dpi",
      type: "choice",
      label: "Sharpness",
      default: "150",
      choices: [
        { value: "72", label: "Small, 72 DPI" },
        { value: "150", label: "Screen, 150 DPI" },
        { value: "300", label: "Print, 300 DPI" },
        { value: "600", label: "Fine print, 600 DPI" },
      ],
    },
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
