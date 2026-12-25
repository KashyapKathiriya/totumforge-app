import { defineTool, type Condition } from "../../core/contract";

const formatting: Condition = { option: "minify", is: [false] };

export default defineTool({
  slug: "sql-formatter",
  ref: "DEV-15",
  name: "SQL formatter",
  description: "Format or minify SQL in many dialects",
  category: "developer",
  aliases: ["sql", "beautify sql", "pretty sql", "minify sql", "postgres", "mysql"],
  layout: "transform",
  network: "none",
  timeout: 15_000,
  inputs: [
    {
      id: "sql",
      kind: "text",
      label: "SQL",
      format: "code",
      placeholder: "Paste a query",
      sample:
        "select c.name, count(o.id) as orders, sum(o.total) as spent from customers c left join orders o on o.customer_id = c.id where o.created_at >= '2026-01-01' group by c.name having sum(o.total) > 100 order by spent desc limit 10;",
    },
  ],
  options: [
    {
      id: "dialect",
      type: "choice",
      label: "Dialect",
      default: "sql",
      choices: [
        { value: "sql", label: "Standard SQL" },
        { value: "postgresql", label: "PostgreSQL" },
        { value: "mysql", label: "MySQL" },
        { value: "mariadb", label: "MariaDB" },
        { value: "sqlite", label: "SQLite" },
        { value: "transactsql", label: "SQL Server" },
        { value: "plsql", label: "Oracle PL/SQL" },
        { value: "bigquery", label: "BigQuery" },
        { value: "snowflake", label: "Snowflake" },
        { value: "redshift", label: "Redshift" },
        { value: "clickhouse", label: "ClickHouse" },
        { value: "duckdb", label: "DuckDB" },
        { value: "trino", label: "Trino" },
        { value: "spark", label: "Spark" },
        { value: "hive", label: "Hive" },
        { value: "db2", label: "Db2" },
      ],
    },
    { id: "minify", type: "switch", label: "Minify", default: false },
    {
      id: "keywords",
      type: "choice",
      label: "Keywords",
      default: "upper",
      when: formatting,
      choices: [
        { value: "upper", label: "UPPER" },
        { value: "lower", label: "lower" },
        { value: "preserve", label: "As written" },
      ],
    },
    {
      id: "indent",
      type: "choice",
      label: "Indent",
      default: "2",
      when: formatting,
      choices: [
        { value: "2", label: "2" },
        { value: "4", label: "4" },
        { value: "tab", label: "Tab" },
      ],
    },
  ],
});
