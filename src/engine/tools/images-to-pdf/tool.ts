import { defineTool } from "../../core/contract";
import { PAPER_CHOICES } from "../../core/pdf-choices";

export default defineTool({
  slug: "images-to-pdf",
  ref: "PDF-06",
  name: "Images to PDF",
  description: "Turn photos and pictures into one PDF, in order",
  category: "pdf",
  aliases: ["jpg to pdf", "png to pdf", "photo to pdf", "picture to pdf", "scan to pdf"],
  layout: "files",
  network: "none",
  limits: "Up to 300 MB of pictures together",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "One page for each picture, in the order of the list",
      accept: ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/avif"],
      run: "together",
    },
  ],
  options: [
    { id: "size", type: "choice", label: "Page size", default: "a4", choices: [...PAPER_CHOICES, { value: "image", label: "Same as each picture" }] },
    {
      id: "orientation",
      type: "choice",
      label: "Orientation",
      default: "auto",
      choices: [
        { value: "auto", label: "Suit each picture" },
        { value: "portrait", label: "Portrait" },
        { value: "landscape", label: "Landscape" },
      ],
      when: { option: "size", is: ["a3", "a4", "a5", "letter", "legal"] },
    },
    {
      id: "fit",
      type: "choice",
      label: "Fit",
      default: "contain",
      choices: [
        { value: "contain", label: "Show the whole picture" },
        { value: "cover", label: "Fill the page and crop" },
        { value: "actual", label: "Never enlarge" },
      ],
      when: { option: "size", is: ["a3", "a4", "a5", "letter", "legal"] },
    },
    { id: "margin", type: "range", label: "Margins", default: 10, min: 0, max: 50, unit: "mm" },
    { id: "name", type: "text", label: "File name", default: "pictures" },
  ],
});
