import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, table: string, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { table }, options, expect });
const holds =
  (...wanted: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    for (const part of wanted) if (!output.value.includes(part)) throw new Error(output.value);
  };

const samples: Sample[] = [
  gives(
    "types and quotes",
    "Id,Full Name,paid\n1,O'Hara,yes\n2,,no",
    'CREATE TABLE "my_table" (\n  "id" INTEGER NOT NULL,\n  "full_name" TEXT,\n  "paid" BOOLEAN NOT NULL\n);\n\nINSERT INTO "my_table" ("id", "full_name", "paid") VALUES\n  (1, \'O\'\'Hara\', TRUE),\n  (2, NULL, FALSE);',
  ),
  gives("MySQL escapes backslashes", "p\nC:\\a", "INSERT INTO `t` (`p`) VALUES\n  ('C:\\\\a');", {
    dialect: "mysql",
    statements: "insert",
    name: "t",
  }),
  {
    name: "SQL Server types",
    inputs: { table: "n,price,when,word\n3000000000,1.25,2026-01-02T03:04:05Z,café\n1,-10,2026-01-02T00:00:00+01:00,x" },
    options: { dialect: "sqlserver", name: "dbo.items" },
    expect: holds("[dbo].[items]", "[n] BIGINT", "[price] DECIMAL(4, 2)", "[when] DATETIMEOFFSET", "[word] NVARCHAR(4)", "N'café'"),
  },
  { name: "keeps leading zeros as text", inputs: { table: "zip\n007\n10" }, expect: holds('"zip" TEXT', "('007')") },
  { name: "batches", inputs: { table: "n\n1\n2\n3" }, options: { batch: 2, statements: "insert" }, expect: holds("(1),\n  (2);", "VALUES\n  (3);") },
  gives("sqlite create only", "d\n2026-01-01", 'CREATE TABLE "my_table" (\n  "d" TEXT NOT NULL\n);', { dialect: "sqlite", statements: "create" }),
  { name: "blank number without NULL", inputs: { table: "a,b\n1,\n2,3" }, options: { nulls: false }, error: "invalid_input" },
  { name: "nothing to insert", inputs: { table: "a,b" }, options: { statements: "insert" }, error: "invalid_input" },
  { name: "empty", inputs: { table: "" }, error: "invalid_input" },
];
export default samples;
