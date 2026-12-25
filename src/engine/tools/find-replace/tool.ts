import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "find-replace",
  ref: "TXT-05",
  name: "Find and replace",
  description: "Replace words or patterns across a whole text",
  category: "text",
  aliases: ["search and replace", "replace text", "bulk replace", "substitute"],
  layout: "transform",
  network: "none",
  timeout: 5000,
  inputs: [
    { id: "find", kind: "text", label: "Find", placeholder: "Text or pattern to find", sample: "oak", field: "text" },
    { id: "replace", kind: "text", label: "Replace with", placeholder: "Leave empty to delete", sample: "walnut", field: "text", optional: true },
    {
      id: "text",
      kind: "text",
      label: "Text",
      placeholder: "Paste the text to change",
      sample: "Cut the oak first.\nOak moves with the seasons, so let the oak rest.",
    },
  ],
  options: [
    { id: "regex", type: "switch", label: "Regular expression", default: false, hint: "Use $1 for the first group" },
    { id: "case", type: "switch", label: "Match case", default: false },
    { id: "word", type: "switch", label: "Whole words only", default: false },
  ],
});
