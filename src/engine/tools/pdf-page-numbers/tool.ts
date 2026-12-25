import { defineTool, type ChoiceOption } from "../../core/contract";

const align = (id: string, label: string): ChoiceOption => ({
  id,
  type: "choice",
  label,
  default: "center",
  choices: [
    { value: "left", label: "Left" },
    { value: "center", label: "Middle" },
    { value: "right", label: "Right" },
  ],
});

export default defineTool({
  slug: "pdf-page-numbers",
  ref: "PDF-12",
  name: "Page numbers and headers",
  description: "Add page numbers, headers and footers to a PDF",
  category: "pdf",
  aliases: ["number pages", "pdf footer", "pdf header", "pagination"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    { id: "footer", type: "text", label: "Footer", default: "Page {page} of {total}", hint: "{page}, {total} and {file} are filled in" },
    align("footerAlign", "Footer position"),
    { id: "header", type: "text", label: "Header", default: "" },
    align("headerAlign", "Header position"),
    {
      id: "style",
      type: "choice",
      label: "Number style",
      default: "digits",
      choices: [
        { value: "digits", label: "1, 2, 3" },
        { value: "roman", label: "i, ii, iii" },
        { value: "ROMAN", label: "I, II, III" },
        { value: "letters", label: "a, b, c" },
      ],
    },
    { id: "start", type: "range", label: "First number", default: 1, min: 0, max: 100000, typed: true },
    { id: "skip", type: "text", label: "Skip pages", default: "", placeholder: "1, or 1-2" },
    { id: "countSkipped", type: "switch", label: "Skipped pages still count", default: false, advanced: true },
    { id: "size", type: "range", label: "Text size", default: 10, min: 6, max: 36, unit: "pt", advanced: true },
    { id: "margin", type: "range", label: "Distance from edge", default: 10, min: 3, max: 50, unit: "mm", advanced: true },
    { id: "color", type: "color", label: "Color", default: "#333333", advanced: true },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
