import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-resize",
  ref: "PDF-45",
  name: "Change PDF page size",
  description: "Fit every page onto A4, Letter or another paper",
  category: "pdf",
  aliases: ["resize pdf", "pdf to a4", "pdf to letter", "scale pdf pages", "add margins to pdf"],
  layout: "files",
  network: "none",
  limits: "Links, form fields and notes on the pages are not kept",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF files",
      hint: "PDF files",
      accept: ["application/pdf"],
      run: "each",
      fields: [{ id: "password", type: "text", label: "Password", default: "", secret: true, onError: "password_required" }],
    },
  ],
  options: [
    {
      id: "paper",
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
    { id: "margin", type: "range", label: "Margin", default: 0, min: 0, max: 50, unit: "mm" },
  ],
});
