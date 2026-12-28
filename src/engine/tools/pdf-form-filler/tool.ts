import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-form-filler",
  ref: "PDF-14",
  name: "Fill PDF form",
  description: "List, fill and flatten the fields of a PDF form",
  category: "pdf",
  aliases: ["pdf form", "fill in pdf", "flatten pdf", "form fields", "acroform", "edit pdf"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "PDF forms", hint: "PDF files with form fields", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "list",
      choices: [
        { value: "list", label: "List the fields" },
        { value: "fill", label: "Fill in" },
        { value: "save", label: "Save the values as JSON" },
      ],
    },
    {
      id: "values",
      type: "text",
      label: "Values",
      default: "",
      placeholder: "name=Ann; agree=yes",
      hint: "name=value pairs, or saved JSON",
      mono: true,
      when: { option: "mode", is: ["fill"] },
    },
    { id: "flatten", type: "switch", label: "Flatten, so it cannot be edited", default: false, when: { option: "mode", is: ["fill"] } },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "Only for locked files" },
  ],
});
