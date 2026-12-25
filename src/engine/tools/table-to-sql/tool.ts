import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "table-to-sql",
  ref: "DAT-12",
  name: "Table to SQL",
  description: "Make CREATE and INSERT statements from a table",
  category: "data",
  aliases: ["csv to sql", "insert statements", "create table", "excel to sql", "postgres", "mysql"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "table",
      kind: "text",
      label: "Table",
      placeholder: "CSV or cells, with headings",
      sample: "id,name,price,added\n1,Bar clamp,12.50,2026-01-14\n2,Joiner's chisel,9.00,2026-02-02\n3,Block plane,48.00,",
      format: "code",
    },
  ],
  options: [
    {
      id: "dialect",
      type: "choice",
      label: "Database",
      default: "postgresql",
      choices: [
        { value: "postgresql", label: "PostgreSQL" },
        { value: "mysql", label: "MySQL" },
        { value: "sqlite", label: "SQLite" },
        { value: "sqlserver", label: "SQL Server" },
      ],
    },
    { id: "name", type: "text", label: "Table name", default: "my_table", mono: true },
    {
      id: "statements",
      type: "choice",
      label: "Make",
      default: "both",
      choices: [
        { value: "both", label: "Create and insert" },
        { value: "create", label: "Create only" },
        { value: "insert", label: "Insert only" },
      ],
    },
    { id: "batch", type: "range", label: "Rows per insert", default: 100, min: 1, max: 1000, typed: true },
    { id: "snake", type: "switch", label: "Tidy column names", default: true, hint: "Full Name becomes full_name" },
    { id: "nulls", type: "switch", label: "Blank cells are NULL", default: true },
  ],
});
