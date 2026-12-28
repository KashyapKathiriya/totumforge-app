import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "loan-calculator",
  ref: "CAL-10",
  name: "Loan and mortgage",
  description: "Monthly payment, schedule and extra payments",
  category: "calculate",
  aliases: ["mortgage calculator", "amortization", "repayment", "interest", "car loan", "emi calculator", "home loan emi"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "amount", type: "text", label: "Amount", default: "250000" },
    { id: "rate", type: "text", label: "Yearly rate %", default: "6" },
    { id: "years", type: "text", label: "Years", default: "25" },
    { id: "extra", type: "text", label: "Extra each month", default: "" },
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "summary",
      choices: [
        { value: "summary", label: "Summary" },
        { value: "schedule", label: "Schedule" },
        { value: "chart", label: "Chart" },
      ],
    },
    { id: "otherRate", type: "text", label: "Compare: rate %", default: "", when: { option: "show", is: ["summary"] } },
    { id: "otherYears", type: "text", label: "Compare: years", default: "", when: { option: "show", is: ["summary"] } },
  ],
});
