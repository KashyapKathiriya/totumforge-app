import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "csv-editor",
  ref: "DAT-02",
  name: "CSV editor",
  description: "Edit, sort and filter a CSV table in a grid",
  category: "data",
  aliases: ["csv viewer", "edit csv", "tsv editor", "open csv", "spreadsheet", "table editor"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
