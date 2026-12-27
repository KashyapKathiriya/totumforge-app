import type { OptionValues, Output, Sample } from "../../core/contract";

const schema =
  '{"type":"object","required":["id"],"additionalProperties":false,"properties":{"id":{"type":"integer"},"tags":{"type":"array","items":{"$ref":"#/$defs/tag"}}},"$defs":{"tag":{"type":"string","minLength":2}}}';
const rows =
  (wanted: string[]) =>
  (output: Output): void => {
    if (output.kind !== "record") throw new Error("Not a record");
    const found = output.rows.map((row) => row.label);
    if (found.join() !== wanted.join()) throw new Error(`Rows: ${found.join()} ${output.rows.map((r) => r.value).join(" | ")}`);
  };
const checks = (name: string, json: string, wanted: string[], used = schema, options: OptionValues = {}): Sample => ({
  name,
  inputs: { json, schema: used },
  options,
  expect: rows(wanted),
});

const samples: Sample[] = [
  checks("valid", '{"id":1,"tags":["ab"]}', ["Result"]),
  checks("paths of nested errors", '{"id":"1","tags":["a",3]}', ["/id", "/tags/0", "/tags/1"]),
  checks("missing and extra", '{"other":1}', ["(root)", "/other"]),
  checks("draft 4 exclusive", "5", ["(root)"], '{"$schema":"http://json-schema.org/draft-04/schema#","maximum":5,"exclusiveMaximum":true}'),
  checks("format", '"nope"', ["(root)"], '{"type":"string","format":"email"}'),
  {
    name: "generates a schema",
    inputs: { json: '[{"a":1,"b":"x"},{"a":2.5,"b":null,"c":true}]' },
    options: { mode: "generate", draft: "7" },
    expect: JSON.stringify(
      {
        $schema: "http://json-schema.org/draft-07/schema#",
        type: "array",
        items: {
          type: "object",
          properties: { a: { type: "number" }, b: { type: ["null", "string"] }, c: { type: "boolean" } },
          required: ["a", "b"],
        },
      },
      null,
      2,
    ),
  },
  { name: "no schema", inputs: { json: "1", schema: "" }, error: "invalid_input" },
  { name: "remote ref", inputs: { json: "1", schema: '{"$ref":"https://example.com/s.json"}' }, error: "invalid_input" },
  { name: "bad data", inputs: { json: "{", schema }, error: "invalid_input" },
  {
    name: "too many unique items",
    inputs: { json: JSON.stringify(Array.from({ length: 6000 }, (_, i) => i)), schema: '{"uniqueItems":true}' },
    error: "too_large",
  },
  {
    name: "says when a number is rounded",
    inputs: { json: "9007199254740993", schema: '{"const":9007199254740992}' },
    expect: (output) => {
      if (!output.facts.some((fact) => fact.includes("too long"))) throw new Error(output.facts.join());
    },
  },
];
export default samples;
