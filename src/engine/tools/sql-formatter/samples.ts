import type { OptionValues, Sample } from "../../core/contract";

const gives = (sql: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${sql.slice(0, 30)} ${JSON.stringify(options)}`,
  inputs: { sql },
  options,
  expect,
});
const small = { minify: true };

const samples: Sample[] = [
  gives("select a, b from t where a=1", "SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  a = 1"),
  gives("SELECT a FROM t", "select\n    a\nfrom\n    t", { keywords: "lower", indent: "4" }),
  gives("select a, -- one\n  'x  -- y' /* two */\nfrom  t ( b )", "select a,'x  -- y' from t (b)", small),
  gives("select /*+ idx */ 'it''s' ;", "select /*+ idx */ 'it''s';", small),
  gives("select 1--1 # c", "select 1--1", { ...small, dialect: "mysql" }),
  gives("select $$ a  b $$,  x", "select $$ a  b $$,x", { ...small, dialect: "postgresql" }),
  gives("select 1\nGO\nselect 2", "select 1\nGO\nselect 2", { ...small, dialect: "transactsql" }),
  { name: "open quote", inputs: { sql: "select 'a" }, options: small, error: "invalid_input" },
  { name: "open quote formatted", inputs: { sql: "select 'a" }, error: "invalid_input" },
  { name: "empty", inputs: { sql: " " }, error: "invalid_input" },
  gives("select 'a'\n  'b'", "select 'a'\n'b'", { ...small, dialect: "postgresql" }),
];
export default samples;
