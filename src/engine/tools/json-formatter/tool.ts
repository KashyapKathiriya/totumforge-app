import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "json-formatter",
  ref: "DEV-01",
  name: "JSON formatter",
  description: "Format, minify, sort keys and find errors",
  category: "developer",
  aliases: ["json", "beautify", "pretty print", "minify json", "validate json", "prettify"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      format: "code",
      placeholder: "Paste JSON",
      sample:
        '{"order":"TF-2041","customer":{"name":"Mara Lindqvist","country":"SE"},"paid":true,"total":148.5,"items":[{"sku":"BIT-08","name":"Hex bit set","qty":2},{"sku":"CLP-31","name":"Bar clamp","qty":1}],"notes":null}',
    },
  ],
  options: [
    {
      id: "indent",
      type: "choice",
      label: "Indent",
      default: "2",
      choices: [
        { value: "2", label: "2" },
        { value: "4", label: "4" },
        { value: "tab", label: "Tab" },
        { value: "0", label: "Minify" },
      ],
    },
    { id: "sort", type: "switch", label: "Sort keys", default: false },
  ],
  commands: [{ name: "json" }, { name: "minify", options: { indent: "0" } }],
});
