import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-compress",
  ref: "PDF-08",
  name: "Compress PDF",
  description: "Make a PDF smaller, mostly by shrinking pictures",
  category: "pdf",
  aliases: ["reduce pdf size", "shrink pdf", "smaller pdf", "optimize pdf"],
  layout: "files",
  network: "none",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "images", type: "switch", label: "Shrink pictures", default: true },
    {
      id: "dpi",
      type: "choice",
      label: "Largest picture sharpness",
      default: "150",
      choices: [
        { value: "96", label: "Small, 96 DPI" },
        { value: "150", label: "Screen, 150 DPI" },
        { value: "220", label: "Office printing, 220 DPI" },
        { value: "300", label: "Print, 300 DPI" },
      ],
      when: { option: "images", is: [true] },
    },
    { id: "quality", type: "range", label: "Picture quality", default: 75, min: 20, max: 95, unit: "%", when: { option: "images", is: [true] } },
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
