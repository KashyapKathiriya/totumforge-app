import type { InputValue, OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, data: InputValue, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { data }, options, expect });
const notes = (name: string, data: string, pattern: RegExp, options: OptionValues = {}): Sample => ({
  name,
  inputs: { data },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !pattern.test(output.facts.join("; "))) throw new Error(output.kind === "text" ? output.facts.join("; ") : "");
  },
});
const csv = 'id,name,price,code\n1,chisel,12.5,007\n2,"clamp, long",8,010';
const rows = '[{"id":1,"name":"chisel","price":12.5,"code":"007"},{"id":2,"name":"clamp, long","price":8,"code":"010"}]';

const samples: Sample[] = [
  gives("CSV to JSON", csv, rows, { to: "json", indent: 0 }),
  gives("JSON to CSV", rows, csv, { to: "csv" }),
  gives("TSV to CSV", "a\tb\n1\t2", "a,b\n1,2", { to: "csv" }),
  gives("YAML to TOML", "name: bench\nsize:\n  w: 120\ntags:\n  - oak", 'name = "bench"\ntags = [ "oak" ]\n\n[size]\nw = 120', { to: "toml" }),
  gives("TOML to YAML", "[server]\nport = 80\nstarted = 2026-01-02", "server:\n  port: 80\n  started: \"2026-01-02\"", { to: "yaml" }),
  gives("XML to JSON", '<?xml version="1.0"?><order id="7"><item>saw</item><item>axe</item></order>', '{"order":{"item":["saw","axe"],"@id":7}}', {
    to: "json",
    indent: 0,
  }),
  gives(
    "JSON to XML",
    '{"order":{"@id":7,"item":["saw","a<b"]}}',
    '<?xml version="1.0" encoding="UTF-8"?>\n<order id="7">\n  <item>saw</item>\n  <item>a&lt;b</item>\n</order>',
    { to: "xml" },
  ),
  gives("INI to JSON", '; note\ndebug=true\n[db]\nport = 5432\nhost="a;b"', '{"debug":true,"db":{"port":5432,"host":"a;b"}}', {
    to: "json",
    indent: 0,
  }),
  gives("JSON to INI", '{"debug":true,"db":{"port":"5432"}}', 'debug=true\n\n[db]\nport="5432"', { to: "ini" }),
  gives("a file", { name: "a.yml", blob: new Blob(["a: 1\n"]) }, '{"a":1}', { to: "json", indent: 0 }),
  notes("null lost in TOML", '{"a":null,"b":1}', /null values were left out/, { to: "toml" }),
  notes("list into TOML", rows, /items/, { to: "toml" }),
  notes("nested into CSV", '[{"a":{"b":1},"c":[1]}]', /dotted column names.*JSON/, { to: "csv" }),
  notes("comments lost", "# hi\na: 1", /Comments are not kept/),
  gives("list into TSV", "- a: 1\n- a: 2", "a\n1\n2", { to: "tsv" }),
  { name: "bad JSON", inputs: { data: '{"a":1,}' }, error: "invalid_input" },
  { name: "bad YAML", inputs: { data: "a: [1" }, options: { from: "yaml" }, error: "invalid_input" },
  { name: "bad XML", inputs: { data: "<a><b></a>" }, error: "invalid_input" },
  { name: "plain words", inputs: { data: "hello there" }, error: "invalid_input" },
  { name: "scalar to TOML", inputs: { data: "5" }, options: { from: "json", to: "toml" }, error: "invalid_input" },
  { name: "empty", inputs: { data: "" }, error: "invalid_input" },
  gives("a blank line is not a record", "a,b\n1,2\n\n3,4", '[{"a":1,"b":2},{"a":3,"b":4}]', { to: "json", indent: 0 }),
  gives("numbered characters in XML", "<a>caf&#233;</a>", '{"a":"café"}', { to: "json", indent: 0 }),
  gives("a comment after a quoted value", 'a="x" ; note', '{"a":"x"}', { from: "ini", to: "json", indent: 0 }),
  gives("a very large TOML number", "a = 12345678901234567890", '{"a":"12345678901234567890"}', { from: "toml", to: "json", indent: 0 }),
];
export default samples;
