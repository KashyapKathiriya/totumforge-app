import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "tax-calculator",
  ref: "CAL-26",
  name: "GST and VAT calculator",
  description: "Add tax to a price, or take it out of a total",
  category: "calculate",
  aliases: ["gst calculator", "vat calculator", "sales tax", "reverse gst", "tax inclusive"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "amount", type: "text", label: "Amount", default: "1000" },
    { id: "rate", type: "text", label: "Tax rate %", default: "18" },
    {
      id: "mode",
      type: "choice",
      label: "The amount",
      default: "add",
      choices: [
        { value: "add", label: "Is before tax" },
        { value: "remove", label: "Includes tax" },
      ],
    },
    {
      id: "split",
      type: "choice",
      label: "Show tax as",
      default: "one",
      choices: [
        { value: "one", label: "One line" },
        { value: "halves", label: "CGST and SGST" },
      ],
    },
  ],
});
