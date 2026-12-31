import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "sql-playground",
  ref: "DEV-91",
  name: "SQL playground",
  description: "Query a SQLite database in your browser, import CSV and chart the results",
  category: "developer",
  aliases: ["sqlite", "database client", "sql editor", "dbeaver", "csv to sql query", "db browser"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
