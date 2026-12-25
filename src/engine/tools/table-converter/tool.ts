import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "table-converter",
  ref: "DAT-15",
  name: "Table converter",
  description: "Turn pasted cells into Markdown, HTML, LaTeX or text tables",
  category: "data",
  aliases: ["markdown table", "html table", "latex table", "csv to markdown", "excel to markdown", "ascii table"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "cells",
      kind: "text",
      label: "Cells",
      placeholder: "Paste from a spreadsheet, or CSV",
      sample: 'Part,Qty,Note\nHex bit,2,"8 mm, short"\nBar clamp,1,600 mm',
      format: "code",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Make",
      default: "markdown",
      choices: [
        { value: "markdown", label: "Markdown" },
        { value: "html", label: "HTML" },
        { value: "latex", label: "LaTeX" },
        { value: "plain", label: "Plain text" },
      ],
    },
    { id: "header", type: "switch", label: "First row is a heading", default: true },
  ],
});
