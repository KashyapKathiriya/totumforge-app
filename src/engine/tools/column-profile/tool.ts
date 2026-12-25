import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "column-profile",
  ref: "DAT-07",
  name: "Column profile",
  description: "See types, blanks, ranges and outliers",
  category: "data",
  aliases: ["profile csv", "data summary", "describe", "outliers", "unique values", "data quality"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "table",
      kind: "text",
      label: "Table",
      placeholder: "CSV or cells, with headings",
      sample:
        "part,price,stocked,added\nclamp,12.50,yes,2026-01-14\nchisel,9.00,yes,2026-02-02\nplane,48.00,no,2026-02-20\nsaw,14.00,yes,\nvice,310.00,no,2026-03-05",
      format: "code",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Show as",
      default: "report",
      choices: [
        { value: "report", label: "Report" },
        { value: "csv", label: "CSV table" },
      ],
    },
  ],
});
