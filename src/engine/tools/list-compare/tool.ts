import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "list-compare",
  ref: "TXT-13",
  name: "List compare",
  description: "Find what two lists share and what is only in one",
  category: "text",
  aliases: ["compare lists", "intersection", "union", "missing items", "set difference"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "left", kind: "text", label: "First list", placeholder: "One item on each line", sample: "oak\nash\nmaple\nwalnut" },
    { id: "right", kind: "text", label: "Second list", placeholder: "One item on each line", sample: "maple\nbirch\nOak " },
  ],
  options: [
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "shared",
      choices: [
        { value: "shared", label: "In both" },
        { value: "left", label: "Only in the first" },
        { value: "right", label: "Only in the second" },
        { value: "union", label: "Everything once" },
      ],
    },
    { id: "case", type: "switch", label: "Match case", default: false },
    { id: "sort", type: "switch", label: "Sort", default: false },
  ],
});
