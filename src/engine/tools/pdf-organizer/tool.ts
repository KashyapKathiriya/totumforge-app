import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-organizer",
  ref: "PDF-04",
  name: "Organize PDF pages",
  description: "Reorder, rotate, delete, copy and insert pages",
  category: "pdf",
  aliases: ["reorder pdf", "rotate pdf", "delete pdf pages", "rearrange pages", "insert pages", "edit pdf"],
  layout: "files",
  network: "none",
  limits: "Up to 5,000 pages in a result",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF files",
      hint: "The PDF to organize, then any PDFs to insert into it",
      accept: ["application/pdf"],
      run: "together",
      fields: [
        { id: "pages", type: "text", label: "Pages to insert", default: "", placeholder: "All, or 1-3, 8" },
        { id: "password", type: "text", label: "Password", default: "", secret: true, onError: "password_required" },
      ],
    },
  ],
  options: [
    { id: "order", type: "text", label: "Page order", default: "", placeholder: "As is, or 3, 1, 2, 4-", hint: "Pages left out are dropped" },
    { id: "delete", type: "text", label: "Delete pages", default: "", placeholder: "2, 5-6" },
    { id: "rotate", type: "text", label: "Rotate pages", default: "", placeholder: "1, 4" },
    {
      id: "angle",
      type: "choice",
      label: "Turn",
      default: "90",
      choices: [
        { value: "90", label: "Right" },
        { value: "180", label: "Upside down" },
        { value: "270", label: "Left" },
      ],
    },
    { id: "duplicate", type: "text", label: "Duplicate pages", default: "", placeholder: "1" },
    { id: "blank", type: "text", label: "Blank page after", default: "", placeholder: "2, 4" },
    {
      id: "insertAt",
      type: "range",
      label: "Insert other files after page",
      default: 100000,
      min: 0,
      max: 100000,
      typed: true,
      hint: "0 puts them first. A large number puts them last",
      advanced: true,
    },
  ],
});
