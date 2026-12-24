import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-cleaner",
  ref: "TXT-02",
  name: "Text cleaner",
  description: "Tidy spaces, blank lines, quotes and hidden characters",
  category: "text",
  aliases: ["clean", "trim", "whitespace", "strip", "remove duplicates", "dedupe", "duplicate lines"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste messy text",
      sample: "  “Bar clamp”   600 mm  \n\n\n  Hex bit   set, 32 pcs \n   Marking knife\n",
    },
  ],
  options: [
    { id: "trim", type: "switch", label: "Trim each line", default: true },
    { id: "collapse", type: "switch", label: "Collapse repeated spaces", default: true },
    {
      id: "blank",
      type: "choice",
      label: "Blank lines",
      default: "one",
      choices: [
        { value: "keep", label: "Keep" },
        { value: "one", label: "One" },
        { value: "none", label: "None" },
      ],
    },
    { id: "unique", type: "switch", label: "Remove repeated lines", default: false },
    { id: "quotes", type: "switch", label: "Straighten quotes", default: false },
    {
      id: "hidden",
      type: "switch",
      label: "Remove hidden characters",
      default: true,
      advanced: true,
      hint: "Zero-width spaces and marks",
    },
  ],
});
