import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-mail-merge",
  ref: "PDF-40",
  name: "Mail merge",
  description: "Fill a Word template with each row of a spreadsheet",
  category: "pdf",
  aliases: ["mail merge word", "fill word template", "bulk letters", "certificate generator from excel", "docx template"],
  layout: "files",
  network: "none",
  limits: "Add one .docx with {{Column}} marks and one CSV. Up to 500 rows",
  manual: true,
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Template and data",
      hint: "A .docx template and a .csv file",
      accept: ["application/zip", "text/plain"],
      run: "together",
      min: 2,
    },
  ],
  options: [{ id: "name", type: "text", label: "Name each file after", default: "", placeholder: "A column name" }],
});
