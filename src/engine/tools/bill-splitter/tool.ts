import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "bill-splitter",
  ref: "CAL-27",
  name: "Bill splitter",
  description: "Split a bill and tip between people",
  category: "calculate",
  aliases: ["tip calculator", "split the bill", "share expenses", "restaurant"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "bill", type: "text", label: "Bill", default: "2400" },
    { id: "tip", type: "text", label: "Tip %", default: "10" },
    { id: "people", type: "text", label: "People", default: "4" },
    { id: "round", type: "switch", label: "Round each share up to a whole number", default: false },
  ],
});
