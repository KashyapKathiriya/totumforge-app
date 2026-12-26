import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "office-to-pdf",
  ref: "PDF-29",
  name: "Office to PDF",
  description: "Turn Excel sheets and PowerPoint slides into PDF",
  category: "pdf",
  aliases: ["excel to pdf", "xlsx to pdf", "powerpoint to pdf", "pptx to pdf", "slides to pdf"],
  layout: "files",
  network: "none",
  limits: "Up to 60,000 filled cells or 500 slides",
  manual: true,
  inputs: [
    { id: "files", kind: "files", label: "Office files", hint: "Excel .xlsx or PowerPoint .pptx files", accept: ["application/zip"], run: "each" },
  ],
  options: [
    {
      id: "size",
      type: "choice",
      label: "Paper for sheets",
      default: "a4",
      choices: [
        { value: "a4", label: "A4" },
        { value: "letter", label: "Letter" },
        { value: "legal", label: "Legal" },
        { value: "a3", label: "A3" },
      ],
    },
    {
      id: "turn",
      type: "choice",
      label: "Sheet orientation",
      default: "auto",
      choices: [
        { value: "auto", label: "Decide from the columns" },
        { value: "portrait", label: "Portrait" },
        { value: "landscape", label: "Landscape" },
      ],
    },
  ],
});
