import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "spreadsheet",
  ref: "SHT-01",
  name: "Spreadsheet",
  description: "A spreadsheet with formulas, sheets and formatting that opens and saves Excel files",
  category: "data",
  aliases: ["excel online", "google sheets alternative", "xlsx editor", "open excel file", "csv editor", "excel viewer", "sheets"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
