import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "json-schema",
  ref: "DEV-11",
  name: "JSON Schema validator",
  description: "Check JSON against a schema, or make one",
  category: "developer",
  aliases: ["json schema", "validate schema", "schema generator", "openapi schema"],
  layout: "transform",
  network: "none",
  timeout: 15_000,
  inputs: [
    {
      id: "json",
      kind: "text",
      label: "JSON",
      format: "code",
      placeholder: "Paste JSON",
      sample: '{\n  "order": "TF-2041",\n  "total": "148.50",\n  "items": [{ "sku": "BIT-08", "qty": 0 }]\n}',
    },
    {
      id: "schema",
      kind: "text",
      label: "Schema",
      format: "code",
      placeholder: "Paste a JSON Schema",
      sample:
        '{\n  "type": "object",\n  "required": ["order", "total", "items"],\n  "properties": {\n    "order": { "type": "string", "pattern": "^TF-[0-9]+$" },\n    "total": { "type": "number", "minimum": 0 },\n    "items": {\n      "type": "array",\n      "items": {\n        "type": "object",\n        "required": ["sku", "qty"],\n        "properties": { "sku": { "type": "string" }, "qty": { "type": "integer", "minimum": 1 } }\n      }\n    }\n  }\n}',
      when: { option: "mode", is: ["validate"] },
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "validate",
      choices: [
        { value: "validate", label: "Validate" },
        { value: "generate", label: "Generate a schema" },
      ],
    },
    {
      id: "draft",
      type: "choice",
      label: "Draft",
      default: "auto",
      choices: [
        { value: "auto", label: "Auto" },
        { value: "2020-12", label: "2020-12" },
        { value: "2019-09", label: "2019-09" },
        { value: "7", label: "Draft 7" },
        { value: "4", label: "Draft 4" },
      ],
    },
  ],
});
