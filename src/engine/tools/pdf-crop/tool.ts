import { defineTool, type RangeOption } from "../../core/contract";
import { PAPER_CHOICES } from "../../core/pdf-choices";

const side = (id: string, label: string): RangeOption => ({
  id,
  type: "range",
  label,
  default: 10,
  min: 0,
  max: 200,
  unit: "mm",
  typed: true,
  when: { option: "mode", is: ["margins"] },
});

export default defineTool({
  slug: "pdf-crop",
  ref: "PDF-17",
  name: "Crop and resize PDF",
  description: "Trim page edges or move pages to a paper size",
  category: "pdf",
  aliases: ["crop pdf", "resize pdf", "trim margins", "pdf to a4", "page size"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "margins",
      choices: [
        { value: "margins", label: "Crop by margins" },
        { value: "auto", label: "Crop white edges" },
        { value: "size", label: "Change paper size" },
      ],
    },
    side("top", "Cut from top"),
    side("bottom", "Cut from bottom"),
    side("left", "Cut from left"),
    side("right", "Cut from right"),
    { id: "padding", type: "range", label: "White border to keep", default: 5, min: 0, max: 50, unit: "mm", when: { option: "mode", is: ["auto"] } },
    { id: "size", type: "choice", label: "Paper size", default: "a4", choices: PAPER_CHOICES, when: { option: "mode", is: ["size"] } },
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
