import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-attachments",
  ref: "PDF-30",
  name: "PDF attachments",
  description: "List and save the files attached inside a PDF",
  category: "pdf",
  aliases: ["embedded files", "extract attachments", "pdf portfolio", "factur-x"],
  layout: "files",
  network: "none",
  limits: "Up to 500 MB of attachments",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "list",
      choices: [
        { value: "list", label: "List them" },
        { value: "save", label: "Save them" },
      ],
    },
    {
      id: "only",
      type: "text",
      label: "Only this one",
      default: "",
      placeholder: "All, or a number or name",
      when: { option: "mode", is: ["save"] },
    },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
