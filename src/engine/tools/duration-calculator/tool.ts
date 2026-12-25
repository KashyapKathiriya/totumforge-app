import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "duration-calculator",
  ref: "CAL-07",
  name: "Duration calculator",
  description: "Add and subtract times, and get decimal hours",
  category: "calculate",
  aliases: ["add time", "timesheet", "hours and minutes", "decimal hours"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "times",
      kind: "text",
      label: "Times",
      placeholder: "One per line, such as 2h 30m, 1:45 or -15m",
      sample: "8:15\n7h 50m\n-30m\n6:05",
      format: "code",
    },
  ],
  options: [{ id: "rate", type: "text", label: "Hourly rate", default: "", placeholder: "Optional" }],
});
