import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "mode", is });

export default defineTool({
  slug: "date-calculator",
  ref: "CAL-06",
  name: "Date calculator",
  description: "Count the days between dates, or add time to one",
  category: "calculate",
  aliases: ["days between", "add days", "age calculator", "workdays", "week number", "countdown", "date difference"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "from", kind: "text", label: "Date", placeholder: "2026-12-25 or today", sample: "2026-12-25", field: "text" },
    { id: "to", kind: "text", label: "Second date", placeholder: "2027-03-31 or today", sample: "2027-03-31", field: "text", when: only("between") },
    {
      id: "amount",
      kind: "text",
      label: "Add",
      placeholder: "3 weeks 2 days, or -1 month",
      sample: "3 weeks 2 days",
      field: "text",
      when: only("add"),
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Work out",
      default: "between",
      choices: [
        { value: "between", label: "Between" },
        { value: "add", label: "Add" },
      ],
    },
  ],
});
