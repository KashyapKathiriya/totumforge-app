import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-to-excel",
  ref: "PDF-34",
  name: "PDF to Excel",
  description: "Pull the tables out of a PDF into a spreadsheet",
  category: "pdf",
  aliases: ["pdf to xlsx", "pdf to csv", "extract tables from pdf", "pdf table extractor", "bank statement to excel"],
  layout: "files",
  network: "none",
  limits: "Tables are found from how the text lines up, so check merged and wrapped cells. Scans need OCR first",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
  options: [
    {
      id: "take",
      type: "choice",
      label: "Take",
      default: "tables",
      choices: [
        { value: "tables", label: "Tables only" },
        { value: "all", label: "Every line" },
      ],
    },
    {
      id: "to",
      type: "choice",
      label: "Write",
      default: "xlsx",
      choices: [
        { value: "xlsx", label: "Excel" },
        { value: "csv", label: "CSV" },
      ],
    },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "For locked files" },
  ],
});
