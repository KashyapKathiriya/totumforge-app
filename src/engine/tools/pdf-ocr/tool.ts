import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-ocr",
  ref: "PDF-22",
  name: "OCR to searchable PDF",
  description: "Make scanned pages searchable",
  category: "pdf",
  aliases: ["searchable pdf", "scan to text", "ocr pdf", "recognize text", "tesseract"],
  layout: "files",
  network: "assets",
  limits: "Up to 200 pages at a time",
  asset: { name: "Text recognition", size: "about 7 MB", from: "this app’s own files" },
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "Scanned PDF files in English or Spanish", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
    {
      id: "language",
      type: "choice",
      label: "Language",
      default: "eng",
      choices: [
        { value: "eng", label: "English" },
        { value: "spa", label: "Spanish" },
      ],
    },
    { id: "skip", type: "switch", label: "Skip pages that already have text", default: true },
    {
      id: "dpi",
      type: "choice",
      label: "Reading sharpness",
      default: "200",
      choices: [
        { value: "150", label: "Faster, 150 DPI" },
        { value: "200", label: "Normal, 200 DPI" },
        { value: "300", label: "Small print, 300 DPI" },
      ],
    },
    {
      id: "password",
      type: "text",
      label: "Password",
      default: "",
      secret: true,
      advanced: true,
      hint: "For locked files. The result is not locked",
    },
  ],
});
