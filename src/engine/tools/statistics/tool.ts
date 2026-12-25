import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "statistics",
  ref: "CAL-13",
  name: "Statistics calculator",
  description: "Mean, median, spread and percentiles of a list",
  category: "calculate",
  aliases: ["mean", "median", "average", "standard deviation", "percentile", "sum of numbers"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "numbers",
      kind: "text",
      label: "Numbers",
      placeholder: "One per line, or separated by spaces or commas",
      sample: "12, 15, 11, 19, 15, 22, 14, 15",
      format: "wrap",
    },
  ],
  options: [{ id: "percentile", type: "range", label: "Percentile", default: 90, min: 1, max: 99 }],
});
