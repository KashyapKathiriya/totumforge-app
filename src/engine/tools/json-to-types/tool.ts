import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "json-to-types",
  ref: "DEV-12",
  name: "JSON to types",
  description: "Turn JSON into TypeScript, Zod, Go and more",
  category: "developer",
  aliases: ["json to typescript", "zod", "go struct", "pydantic", "serde", "data class", "quicktype"],
  layout: "transform",
  network: "none",
  timeout: 10_000,
  inputs: [
    {
      id: "json",
      kind: "text",
      label: "JSON",
      format: "code",
      placeholder: "Paste an example of the JSON",
      sample:
        '{\n  "order": "TF-2041",\n  "paid": true,\n  "total": 148.5,\n  "customer": { "name": "Mara Lindqvist", "country": "SE" },\n  "items": [\n    { "sku": "BIT-08", "qty": 2 },\n    { "sku": "CLP-31", "qty": 1, "note": null }\n  ]\n}',
    },
  ],
  options: [
    {
      id: "language",
      type: "choice",
      label: "Language",
      default: "typescript",
      choices: [
        { value: "typescript", label: "TypeScript" },
        { value: "zod", label: "Zod" },
        { value: "go", label: "Go" },
        { value: "python", label: "Python" },
        { value: "rust", label: "Rust" },
        { value: "csharp", label: "C#" },
        { value: "java", label: "Java" },
        { value: "kotlin", label: "Kotlin" },
      ],
    },
    { id: "root", type: "text", label: "Name of the top type", default: "Root", mono: true },
  ],
});
