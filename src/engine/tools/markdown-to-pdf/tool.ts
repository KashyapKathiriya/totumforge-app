import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "markdown-to-pdf",
  ref: "PDF-25",
  name: "Markdown or HTML to PDF",
  description: "Set Markdown or simple HTML on PDF pages",
  category: "pdf",
  aliases: ["md to pdf", "html to pdf", "text to pdf", "make pdf", "readme to pdf"],
  layout: "transform",
  network: "none",
  manual: true,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Markdown or HTML",
      placeholder: "# Title",
      sample:
        "# Workshop notes\n\nWe **glued** the frame and left it *overnight*.\n\n## To do\n\n1. Sand the top\n2. Oil both sides\n\n| Part | Wood | Length |\n|---|---|---|\n| Leg | Oak | 720 mm |\n| Rail | Ash | 540 mm |\n\n> Measure twice, cut once.",
      format: "code",
      acceptsFile: true,
    },
  ],
  options: [
    {
      id: "read",
      type: "choice",
      label: "Read as",
      default: "auto",
      choices: [
        { value: "auto", label: "Decide from the text" },
        { value: "markdown", label: "Markdown" },
        { value: "html", label: "HTML" },
      ],
    },
    {
      id: "size",
      type: "choice",
      label: "Paper",
      default: "a4",
      choices: [
        { value: "a4", label: "A4" },
        { value: "letter", label: "Letter" },
        { value: "legal", label: "Legal" },
        { value: "a3", label: "A3" },
        { value: "a5", label: "A5" },
      ],
    },
    {
      id: "turn",
      type: "choice",
      label: "Orientation",
      default: "portrait",
      choices: [
        { value: "portrait", label: "Portrait" },
        { value: "landscape", label: "Landscape" },
      ],
    },
    { id: "margin", type: "range", label: "Margin", default: 20, min: 5, max: 50, unit: "mm" },
    {
      id: "font",
      type: "choice",
      label: "Style",
      default: "sans",
      choices: [
        { value: "sans", label: "Sans serif" },
        { value: "serif", label: "Serif" },
      ],
    },
    { id: "points", type: "range", label: "Text size", default: 11, min: 7, max: 18, unit: "pt" },
  ],
});
