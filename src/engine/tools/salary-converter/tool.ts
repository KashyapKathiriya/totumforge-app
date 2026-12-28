import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "salary-converter",
  ref: "CAL-28",
  name: "Salary converter",
  description: "Turn hourly, monthly or yearly pay into the others",
  category: "calculate",
  aliases: ["hourly to salary", "annual salary", "ctc", "pay calculator", "wage"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "pay", type: "text", label: "Pay", default: "60000" },
    {
      id: "per",
      type: "choice",
      label: "Paid per",
      default: "year",
      choices: [
        { value: "hour", label: "Hour" },
        { value: "day", label: "Day" },
        { value: "week", label: "Week" },
        { value: "month", label: "Month" },
        { value: "year", label: "Year" },
      ],
    },
    { id: "hours", type: "text", label: "Hours a week", default: "40" },
    { id: "days", type: "text", label: "Days a week", default: "5" },
    { id: "weeks", type: "text", label: "Paid weeks a year", default: "52" },
  ],
});
