import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-to-pdf",
  ref: "PDF-32",
  name: "Word to PDF",
  description: "Turn a .docx document into a PDF",
  category: "pdf",
  aliases: ["docx to pdf", "doc to pdf", "convert word to pdf", "save word as pdf", "word file to pdf"],
  layout: "files",
  network: "none",
  limits: "Keeps text, headings, lists, tables and pictures. Page layout and fonts are redone",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "Word files", hint: "Word .docx files", accept: ["application/zip"], run: "each" }],
  options: [
    {
      id: "size",
      type: "choice",
      label: "Paper",
      default: "a4",
      choices: [
        { value: "a4", label: "A4" },
        { value: "letter", label: "Letter" },
        { value: "legal", label: "Legal" },
      ],
    },
    {
      id: "font",
      type: "choice",
      label: "Font",
      default: "serif",
      choices: [
        { value: "serif", label: "Serif" },
        { value: "sans", label: "Sans serif" },
      ],
    },
    { id: "text", type: "range", label: "Text size", default: 11, min: 8, max: 18, unit: "pt" },
    {
      id: "margin",
      type: "choice",
      label: "Margins",
      default: "72",
      choices: [
        { value: "36", label: "Narrow" },
        { value: "54", label: "Medium" },
        { value: "72", label: "Normal" },
      ],
    },
  ],
});
