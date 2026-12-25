import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "roman-numerals",
  ref: "CAL-16",
  name: "Roman numerals",
  description: "Roman numerals, and numbers in words",
  category: "calculate",
  aliases: ["roman numeral", "number to words", "ordinal", "cheque amount"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "number", kind: "text", label: "Number", placeholder: "2026 or MMXXVI", sample: "2026", field: "text" }],
  options: [],
});
