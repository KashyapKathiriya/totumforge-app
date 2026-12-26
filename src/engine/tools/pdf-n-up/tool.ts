import { defineTool } from "../../core/contract";
import { PAPER_CHOICES } from "../../core/pdf-choices";

export default defineTool({
  slug: "pdf-n-up",
  ref: "PDF-18",
  name: "N-up and booklet",
  description: "Several pages per sheet, or folded booklet order",
  category: "pdf",
  aliases: ["pages per sheet", "2 up", "4 up", "booklet", "imposition", "handout"],
  layout: "files",
  network: "none",
  limits: "Up to 2,000 pages at a time",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "layout",
      type: "choice",
      label: "Layout",
      default: "2",
      choices: [
        { value: "2", label: "2 per sheet" },
        { value: "4", label: "4 per sheet" },
        { value: "9", label: "9 per sheet" },
        { value: "booklet", label: "Booklet" },
      ],
    },
    { id: "size", type: "choice", label: "Paper size", default: "a4", choices: PAPER_CHOICES },
    { id: "margin", type: "range", label: "Spacing", default: 8, min: 0, max: 30, unit: "mm" },
    { id: "border", type: "switch", label: "Outline each page", default: false },
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
