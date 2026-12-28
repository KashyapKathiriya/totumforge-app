import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ocr-extract",
  ref: "AI-01",
  name: "Image to text",
  description: "Read text in photos, scans and screenshots",
  category: "ai",
  aliases: ["ocr", "extract text from image", "read image", "scan", "tesseract", "screenshot to text", "hindi ocr", "spanish ocr"],
  layout: "files",
  network: "assets",
  asset: { name: "Text recognition", size: "about 7 MB, and 2 MB for another language", from: "this app’s own files" },
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "A photo, scan or screenshot with printed text",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "language",
      type: "choice",
      label: "Language",
      default: "eng",
      choices: [
        { value: "eng", label: "English" },
        { value: "hin", label: "Hindi" },
        { value: "eng+hin", label: "English and Hindi" },
        { value: "spa", label: "Spanish" },
      ],
    },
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
