import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "compound-interest",
  ref: "CAL-11",
  name: "Compound interest",
  description: "See savings grow with deposits and inflation",
  category: "calculate",
  aliases: ["savings calculator", "investment growth", "future value", "interest"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "start", type: "text", label: "Starting amount", default: "5000" },
    { id: "deposit", type: "text", label: "Monthly deposit", default: "200" },
    { id: "rate", type: "text", label: "Yearly rate %", default: "5" },
    { id: "years", type: "text", label: "Years", default: "20" },
    { id: "inflation", type: "text", label: "Inflation %", default: "2.5" },
    {
      id: "often",
      type: "choice",
      label: "Interest added",
      default: "12",
      choices: [
        { value: "1", label: "Yearly" },
        { value: "4", label: "Quarterly" },
        { value: "12", label: "Monthly" },
        { value: "365", label: "Daily" },
        { value: "0", label: "Continuously" },
      ],
    },
    {
      id: "when",
      type: "choice",
      label: "Deposit at",
      default: "end",
      advanced: true,
      choices: [
        { value: "end", label: "Month end" },
        { value: "start", label: "Month start" },
      ],
    },
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "chart",
      choices: [
        { value: "chart", label: "Chart" },
        { value: "summary", label: "Summary" },
        { value: "table", label: "CSV table" },
      ],
    },
  ],
});
