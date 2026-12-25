import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "mode", is });

export default defineTool({
  slug: "text-repeater",
  ref: "TXT-11",
  name: "Text repeater",
  description: "Repeat text, or combine every item of lists",
  category: "text",
  aliases: ["repeat text", "cross join", "combine lists", "combinations", "duplicate text"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "text", kind: "text", label: "Text or first list", placeholder: "Text to repeat, or one item on each line", sample: "walnut\noak\nash" },
    { id: "second", kind: "text", label: "Second list", placeholder: "One item on each line", sample: "shelf\nbench\nstool", when: only("combine") },
    { id: "third", kind: "text", label: "Third list", placeholder: "Optional", sample: "small\nlarge", optional: true, when: only("combine") },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "repeat",
      choices: [
        { value: "repeat", label: "Repeat" },
        { value: "combine", label: "Combine lists" },
      ],
    },
    { id: "count", type: "range", label: "Times", default: 5, min: 1, max: 10000, typed: true, when: only("repeat") },
    { id: "separator", type: "text", label: "Between results", default: "\\n", mono: true, hint: "\\n is a new line, \\t a tab" },
    { id: "joiner", type: "text", label: "Between items", default: " ", mono: true, when: only("combine") },
    { id: "number", type: "switch", label: "Number {n}", default: true, hint: "Writes 1, 2, 3 where the text says {n}", when: only("repeat") },
  ],
});
