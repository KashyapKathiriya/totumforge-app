import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "action", is });

export default defineTool({
  slug: "line-tools",
  ref: "TXT-04",
  name: "Line tools",
  description: "Sort, dedupe, number, join and split lines",
  category: "text",
  aliases: ["sort lines", "remove duplicates", "dedupe", "number lines", "reverse lines", "shuffle lines", "join lines"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "text", kind: "text", label: "Input", placeholder: "Paste one item on each line", sample: "walnut\noak\nash\noak\nmaple 10\nmaple 9" },
  ],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "sort",
      choices: [
        { value: "sort", label: "Sort A to Z" },
        { value: "sortDown", label: "Sort Z to A" },
        { value: "length", label: "Sort by length" },
        { value: "reverse", label: "Reverse order" },
        { value: "shuffle", label: "Shuffle" },
        { value: "unique", label: "Remove duplicates" },
        { value: "number", label: "Number the lines" },
        { value: "wrap", label: "Add text around lines" },
        { value: "join", label: "Join into one line" },
        { value: "split", label: "Split into lines" },
      ],
    },
    { id: "before", type: "text", label: "Before each line", default: "", mono: true, when: only("wrap") },
    { id: "after", type: "text", label: "After each line", default: "", mono: true, when: only("wrap") },
    { id: "separator", type: "text", label: "Separator", default: ", ", mono: true, when: only("join", "split"), hint: "\\t is a tab" },
    { id: "trim", type: "switch", label: "Trim spaces", default: false },
    { id: "empty", type: "switch", label: "Remove empty lines", default: false },
  ],
  commands: [
    { name: "sort", options: { action: "sort" } },
    { name: "dedupe", options: { action: "unique" } },
  ],
});
