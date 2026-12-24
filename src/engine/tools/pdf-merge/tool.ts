import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-merge",
  ref: "PDF-01",
  name: "Merge PDF",
  description: "Join PDF files in your order, whole or by page range",
  category: "pdf",
  aliases: ["combine pdf", "join pdf", "pdf merge", "merge documents", "append pdf"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF files",
      hint: "Two or more PDF files",
      accept: ["application/pdf"],
      run: "together",
      min: 2,
      fields: [
        { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
        { id: "password", type: "text", label: "Password", default: "", secret: true, onError: "password_required" },
      ],
    },
  ],
  options: [
    { id: "name", type: "text", label: "File name", default: "merged" },
    { id: "bookmarks", type: "switch", label: "Add a bookmark for each file", default: true },
  ],
});
