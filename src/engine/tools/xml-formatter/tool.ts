import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "xml-formatter",
  ref: "DEV-16",
  name: "XML formatter",
  description: "Format, minify, check and query XML",
  category: "developer",
  aliases: ["xml", "beautify xml", "validate xml", "xpath", "minify xml", "svg", "rss"],
  layout: "transform",
  network: "none",
  timeout: 15_000,
  inputs: [
    {
      id: "xml",
      kind: "text",
      label: "XML",
      format: "code",
      placeholder: "Paste XML",
      sample:
        '<?xml version="1.0" encoding="UTF-8"?><orders><order id="TF-2041" paid="true"><customer>Mara Lindqvist</customer><item sku="BIT-08" qty="2">Hex bit set</item><item sku="CLP-31" qty="1">Bar clamp</item></order></orders>',
    },
    {
      id: "path",
      kind: "text",
      label: "Path",
      field: "text",
      placeholder: "//order/item/@sku",
      sample: "//order/item/@sku",
      when: { option: "action", is: ["query"] },
    },
  ],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "format",
      choices: [
        { value: "format", label: "Format" },
        { value: "minify", label: "Minify" },
        { value: "validate", label: "Validate" },
        { value: "query", label: "Query" },
      ],
    },
    {
      id: "indent",
      type: "choice",
      label: "Indent",
      default: "2",
      when: { option: "action", is: ["format", "query"] },
      choices: [
        { value: "2", label: "2" },
        { value: "4", label: "4" },
        { value: "tab", label: "Tab" },
      ],
    },
    { id: "comments", type: "switch", label: "Keep comments", default: true, when: { option: "action", is: ["format", "minify", "query"] } },
  ],
});
