import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "currency-converter",
  ref: "CAL-18",
  name: "Currency converter",
  description: "Convert money with rates you type in",
  category: "calculate",
  aliases: ["exchange rate", "money converter", "forex", "foreign currency"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "rates",
      kind: "text",
      label: "Your rates (what 1 of the base buys)",
      placeholder: "USD 1.09\nGBP 0.85",
      sample: "# Example figures, not live rates\nUSD 1.10\nGBP 0.85\nJPY 160",
      format: "code",
    },
  ],
  options: [
    { id: "amount", type: "text", label: "Amount", default: "100" },
    { id: "base", type: "text", label: "Base of the rates", default: "EUR" },
    { id: "from", type: "text", label: "From", default: "", placeholder: "The base" },
    { id: "to", type: "text", label: "To (shown first)", default: "", placeholder: "USD" },
  ],
});
