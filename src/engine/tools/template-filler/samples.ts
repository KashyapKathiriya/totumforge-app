import type { Sample } from "../../core/contract";

const gives = (name: string, template: string, table: string, expect: string, options = {}): Sample => ({
  name,
  inputs: { template, table },
  options,
  expect,
});

const samples: Sample[] = [
  gives("one result per row", "Hi {{name}}", "name\nAna\nBo", "Hi Ana\n\nHi Bo"),
  gives("tabs and filters", "{{#}}. {{ name | upper }} ({{city|default:unknown}})", "name\tcity\nana\t", "1. ANA (unknown)"),
  gives("quoted cells", "{{a}}", 'a,b\n"x, ""y""",2', 'x, "y"'),
  gives("JSON rows", "{{n}}={{v}}", '[{"n":"a","v":1},{"n":"b","v":null}]', "a=1\nb=", { between: "line" }),
  gives("keeps unknown slots", "{{a}} {{zz}}", "a\n1", "1 {{zz}}", { missing: "keep" }),
  gives("blanks unknown slots", "{{a}}[{{zz}}]", "a\n1", "1[]", { missing: "blank" }),
  gives("values are not filled again", "{{a}}", "a\n{{a}}", "{{a}}"),
  { name: "unknown column", inputs: { template: "{{zz}}", table: "a\n1" }, error: "invalid_input" },
  { name: "no rows", inputs: { template: "{{a}}", table: "a" }, error: "invalid_input" },
  { name: "no slots", inputs: { template: "hello", table: "a\n1" }, error: "invalid_input" },
  { name: "open quote", inputs: { template: "{{a}}", table: 'a\n"x' }, error: "invalid_input" },
  { name: "empty", inputs: { template: "", table: "" }, error: "invalid_input" },
];
export default samples;
