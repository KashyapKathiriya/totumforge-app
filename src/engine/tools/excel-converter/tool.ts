import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "excel-converter",
  ref: "DAT-10",
  name: "Excel converter",
  description: "Turn XLSX sheets into CSV or JSON, and back",
  category: "data",
  aliases: ["xlsx to csv", "csv to xlsx", "excel to json", "spreadsheet", "open excel"],
  layout: "files",
  network: "none",
  limits: "Workbooks up to 30 MB and a million cells",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Spreadsheets",
      hint: "XLSX, CSV or TSV files",
      accept: ["application/zip", "text/plain", ".xlsx", ".csv", ".tsv"],
      run: "each",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Make",
      default: "auto",
      choices: [
        { value: "auto", label: "CSV, or XLSX from CSV" },
        { value: "csv", label: "CSV" },
        { value: "tsv", label: "TSV" },
        { value: "json", label: "JSON" },
        { value: "xlsx", label: "Excel (XLSX)" },
      ],
    },
    { id: "sheet", type: "text", label: "Sheet", default: "", placeholder: "Name or number", hint: "Empty takes every sheet" },
    { id: "range", type: "text", label: "Cells", default: "", mono: true, placeholder: "A1:D20" },
    { id: "header", type: "switch", label: "First row is a heading", default: true, when: { option: "to", is: ["json"] } },
    {
      id: "bom",
      type: "switch",
      label: "Mark as UTF-8 for Excel",
      default: false,
      advanced: true,
      when: { option: "to", is: ["auto", "csv", "tsv"] },
    },
  ],
});
