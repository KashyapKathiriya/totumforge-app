import { defineTool, type TextOption } from "../../core/contract";

const field = (id: string, label: string): TextOption => ({
  id,
  type: "text",
  label,
  default: "",
  placeholder: "Unchanged",
  when: { option: "mode", is: ["edit"] },
});

export default defineTool({
  slug: "pdf-metadata",
  ref: "PDF-19",
  name: "PDF metadata",
  description: "View, edit or remove a PDF's hidden details",
  category: "pdf",
  aliases: ["pdf properties", "pdf author", "pdf title", "clean pdf", "exif pdf"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "view",
      choices: [
        { value: "view", label: "View" },
        { value: "edit", label: "Edit" },
        { value: "remove", label: "Remove all" },
      ],
    },
    field("title", "Title"),
    field("author", "Author"),
    field("subject", "Subject"),
    { ...field("keywords", "Keywords"), hint: "Separate with commas. A single - clears any field" },
    {
      id: "password",
      type: "text",
      label: "Password",
      default: "",
      secret: true,
      advanced: true,
      hint: "For locked files. Saved copies are not locked",
    },
  ],
});
