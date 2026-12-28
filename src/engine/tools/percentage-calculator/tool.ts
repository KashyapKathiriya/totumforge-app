import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "percentage-calculator",
  ref: "CAL-08",
  name: "Percentage calculator",
  description: "Work out shares, changes, discounts and tips",
  category: "calculate",
  aliases: ["percent", "discount", "tip calculator", "percent change", "percent of", "split bill", "discount calculator"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "a", kind: "text", label: "First number", placeholder: "15", sample: "15", field: "text" },
    { id: "b", kind: "text", label: "Second number", placeholder: "2400", sample: "2400", field: "text" },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Question",
      default: "of",
      choices: [
        { value: "of", label: "What is A% of B?" },
        { value: "share", label: "A is what % of B?" },
        { value: "change", label: "Change from A to B" },
        { value: "off", label: "A% off the price B" },
        { value: "on", label: "A% added to B (tax, tip)" },
        { value: "before", label: "B already includes A%" },
      ],
    },
    { id: "people", type: "range", label: "Split between", default: 1, min: 1, max: 100, typed: true, when: { option: "mode", is: ["on", "off"] } },
  ],
});
