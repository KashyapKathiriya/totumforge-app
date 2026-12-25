import { defineTool } from "../../core/contract";

const FORMATS = [
  { value: "json", label: "JSON" },
  { value: "yaml", label: "YAML" },
  { value: "toml", label: "TOML" },
  { value: "csv", label: "CSV" },
  { value: "tsv", label: "TSV" },
  { value: "xml", label: "XML" },
  { value: "ini", label: "INI" },
];

export default defineTool({
  slug: "data-converter",
  ref: "DAT-01",
  name: "Data converter",
  description: "Convert JSON, YAML, TOML, CSV, XML and INI",
  category: "data",
  aliases: ["json to yaml", "yaml to json", "csv to json", "json to csv", "xml to json", "toml", "ini", "tsv"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "data",
      kind: "text",
      label: "Data or file",
      placeholder: "Paste data, or drop a file",
      sample: '[\n  { "id": 1, "name": "chisel", "price": 12.5 },\n  { "id": 2, "name": "bar clamp", "price": 8 }\n]',
      format: "code",
      acceptsFile: true,
    },
  ],
  options: [
    { id: "from", type: "choice", label: "From", default: "auto", choices: [{ value: "auto", label: "Find it" }, ...FORMATS] },
    { id: "to", type: "choice", label: "To", default: "yaml", choices: FORMATS },
    {
      id: "types",
      type: "switch",
      label: "Read numbers and true/false",
      default: true,
      advanced: true,
      hint: "For CSV, TSV, XML and INI. Numbers with leading zeros stay text.",
    },
    { id: "indent", type: "range", label: "JSON and YAML indent", default: 2, min: 0, max: 8, advanced: true },
  ],
});
