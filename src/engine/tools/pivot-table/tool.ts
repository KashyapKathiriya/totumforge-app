import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pivot-table",
  ref: "DAT-06",
  name: "Pivot and group",
  description: "Group rows and total them like a pivot table",
  category: "data",
  aliases: ["pivot table", "group by", "totals", "summarize csv", "aggregate", "cross tab"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "table",
      kind: "text",
      label: "Table",
      placeholder: "CSV or cells, with headings",
      sample: "region,product,units\nNorth,Chisel,12\nSouth,Chisel,7\nNorth,Plane,4\nSouth,Plane,9\nNorth,Chisel,5",
      format: "code",
    },
  ],
  options: [
    { id: "rows", type: "text", label: "Group rows by", default: "", placeholder: "region, product", hint: "Empty uses the first text column" },
    { id: "across", type: "text", label: "Spread across", default: "", placeholder: "product", hint: "Optional column for the headings" },
    { id: "value", type: "text", label: "Values", default: "", placeholder: "units", hint: "Empty uses the first number column" },
    {
      id: "how",
      type: "choice",
      label: "Work out",
      default: "sum",
      choices: [
        { value: "sum", label: "Sum" },
        { value: "average", label: "Average" },
        { value: "count", label: "Count of rows" },
        { value: "unique", label: "Different values" },
        { value: "min", label: "Lowest" },
        { value: "max", label: "Highest" },
        { value: "median", label: "Median" },
      ],
    },
    { id: "totals", type: "switch", label: "Totals", default: true },
  ],
});
