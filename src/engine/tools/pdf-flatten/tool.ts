import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-flatten",
  ref: "PDF-46",
  name: "Flatten or grayscale PDF",
  description: "Redraw pages as pictures, in color, gray or black and white",
  category: "pdf",
  aliases: ["flatten pdf", "grayscale pdf", "black and white pdf", "make pdf not editable", "pdf to scanned"],
  layout: "files",
  network: "none",
  limits: "Text can no longer be selected or searched afterwards",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "color",
      type: "choice",
      label: "Color",
      default: "gray",
      choices: [
        { value: "color", label: "Keep color" },
        { value: "gray", label: "Gray" },
        { value: "bw", label: "Black and white" },
      ],
    },
    {
      id: "dpi",
      type: "choice",
      label: "Sharpness",
      default: "150",
      choices: [
        { value: "100", label: "Small, 100 DPI" },
        { value: "150", label: "Screen, 150 DPI" },
        { value: "300", label: "Print, 300 DPI" },
      ],
    },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
