import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "symbols",
  ref: "TXT-23",
  name: "Symbols and emoji",
  description: "Search for a symbol or emoji and copy it",
  category: "text",
  aliases: ["emoji", "special characters", "html entities", "unicode symbols", "arrows", "character map"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "query", kind: "text", label: "Search", placeholder: "arrow, euro, heart or U+2192", sample: "arrow right", field: "text" }],
  options: [
    {
      id: "copy",
      type: "choice",
      label: "Copy as",
      default: "character",
      choices: [
        { value: "character", label: "Character" },
        { value: "entity", label: "HTML entity" },
        { value: "code", label: "Code point" },
      ],
    },
    { id: "limit", type: "range", label: "Results", default: 30, min: 1, max: 200, typed: true },
  ],
});
