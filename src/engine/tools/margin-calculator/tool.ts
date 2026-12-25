import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "margin-calculator",
  ref: "CAL-12",
  name: "Margin and break-even",
  description: "Markup, margin, tax and units to break even",
  category: "calculate",
  aliases: ["profit margin", "markup calculator", "break even", "pricing", "vat"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "cost", type: "text", label: "Unit cost", default: "24" },
    {
      id: "know",
      type: "choice",
      label: "I know the",
      default: "price",
      choices: [
        { value: "price", label: "Price" },
        { value: "margin", label: "Margin %" },
        { value: "markup", label: "Markup %" },
      ],
    },
    { id: "value", type: "text", label: "Price or percent", default: "40" },
    { id: "tax", type: "text", label: "Sales tax or VAT %", default: "" },
    { id: "taxIn", type: "switch", label: "Price includes tax", default: false, when: { option: "know", is: ["price"] } },
    { id: "fixed", type: "text", label: "Fixed costs", default: "8000" },
    { id: "target", type: "text", label: "Target profit", default: "" },
  ],
});
