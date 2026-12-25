import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "markdown-table-editor",
  ref: "TXT-17",
  name: "Markdown table editor",
  description: "Edit a table in a grid and copy it as Markdown",
  category: "text",
  aliases: ["table generator", "markdown table", "md table", "spreadsheet to markdown"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
