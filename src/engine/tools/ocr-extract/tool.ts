import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ocr-extract",
  ref: "AI-01",
  name: "Image to text",
  description: "Read English text in photos, scans and screenshots",
  category: "ai",
  aliases: ["ocr", "extract text from image", "read image", "scan", "tesseract", "screenshot to text"],
  layout: "files",
  network: "assets",
  asset: { name: "English text recognition", size: "about 7 MB", from: "this app’s own files" },
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "A photo, scan or screenshot with English text",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "layout",
      type: "choice",
      label: "What is in the image",
      default: "auto",
      choices: [
        { value: "auto", label: "Page of text" },
        { value: "block", label: "One block of text" },
        { value: "line", label: "One line" },
        { value: "sparse", label: "Scattered words" },
      ],
    },
    { id: "rotate", type: "switch", label: "Straighten a tilted image", default: false },
    { id: "breaks", type: "switch", label: "Keep line breaks", default: true },
  ],
});
