import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ndjson-tools",
  ref: "DAT-14",
  name: "NDJSON tools",
  description: "Convert between JSON arrays and one record per line",
  category: "data",
  aliases: ["ndjson", "jsonl", "json lines", "ndjson to json"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "NDJSON lines or a JSON array",
      sample: '{"sku":"BIT-08","qty":2}\n{"sku":"CLP-31","qty":1}\n{"sku":"SAW-02","qty":4}',
      format: "code",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Make",
      default: "array",
      choices: [
        { value: "array", label: "A JSON array" },
        { value: "lines", label: "NDJSON lines" },
      ],
    },
    {
      id: "key",
      type: "text",
      label: "Keep records with",
      default: "",
      mono: true,
      placeholder: "qty=2",
      hint: "A top level name, then = and a value",
    },
  ],
});
