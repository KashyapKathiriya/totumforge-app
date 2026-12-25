import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "json-path",
  ref: "DEV-10",
  name: "JSON path tester",
  description: "Query JSON with JSONPath or JMESPath",
  category: "developer",
  aliases: ["jsonpath", "jmespath", "json query", "jq", "filter json"],
  layout: "transform",
  network: "none",
  timeout: 10_000,
  inputs: [
    {
      id: "json",
      kind: "text",
      label: "JSON",
      format: "code",
      placeholder: "Paste JSON",
      sample:
        '{\n  "items": [\n    { "name": "Bar clamp", "price": 18.5 },\n    { "name": "Hex bit set", "price": 9 },\n    { "name": "Chisel", "price": 14 }\n  ]\n}',
    },
    {
      id: "path",
      kind: "text",
      label: "JSONPath",
      field: "text",
      placeholder: "$.items[?@.price > 10].name",
      sample: "$.items[?@.price > 10].name",
      when: { option: "language", is: ["jsonpath"] },
    },
    {
      id: "jmespath",
      kind: "text",
      label: "JMESPath",
      field: "text",
      placeholder: "items[?price > `10`].name",
      sample: "items[?price > `10`].name",
      when: { option: "language", is: ["jmespath"] },
    },
  ],
  options: [
    {
      id: "language",
      type: "choice",
      label: "Language",
      default: "jsonpath",
      choices: [
        { value: "jsonpath", label: "JSONPath" },
        { value: "jmespath", label: "JMESPath" },
      ],
    },
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "values",
      when: { option: "language", is: ["jsonpath"] },
      choices: [
        { value: "values", label: "Values" },
        { value: "paths", label: "Paths" },
        { value: "both", label: "Both" },
      ],
    },
  ],
});
