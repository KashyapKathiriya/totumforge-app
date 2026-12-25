import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "csv-cleaner",
  ref: "DAT-03",
  name: "CSV cleaner",
  description: "Trim, dedupe, fill blanks and fix dates",
  category: "data",
  aliases: ["clean csv", "remove duplicates", "dedupe", "trim cells", "fix dates", "data cleaning"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "table",
      kind: "text",
      label: "Table",
      placeholder: "Paste CSV or cells from a spreadsheet",
      sample: "name,joined,city\n Ada Park ,14/03/2026,Leeds\nBen Ode,2 April 2026,\nAda Park,14/03/2026,Leeds\n,,\nCy Moss,09/04/2026, York ",
      format: "code",
    },
  ],
  options: [
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "table",
      choices: [
        { value: "table", label: "Cleaned table" },
        { value: "report", label: "Change report" },
      ],
    },
    { id: "header", type: "switch", label: "First row is a heading", default: true },
    { id: "trim", type: "switch", label: "Trim spaces", default: true },
    { id: "dedupe", type: "switch", label: "Remove repeated rows", default: true },
    { id: "empty", type: "switch", label: "Remove empty rows and columns", default: true },
    { id: "dates", type: "switch", label: "Write dates as 2026-03-09", default: true },
    {
      id: "order",
      type: "choice",
      label: "Dates like 3/4/2026",
      default: "auto",
      choices: [
        { value: "auto", label: "Work it out" },
        { value: "dmy", label: "Day first" },
        { value: "mdy", label: "Month first" },
      ],
      when: { option: "dates", is: [true] },
    },
    {
      id: "fill",
      type: "choice",
      label: "Blank cells",
      default: "keep",
      choices: [
        { value: "keep", label: "Leave blank" },
        { value: "above", label: "Copy from above" },
        { value: "value", label: "Fill with text" },
      ],
    },
    { id: "with", type: "text", label: "Fill with", default: "N/A", when: { option: "fill", is: ["value"] } },
    { id: "spaces", type: "switch", label: "Collapse repeated spaces", default: false, advanced: true },
    { id: "anyCase", type: "switch", label: "Repeats ignore capitals", default: false, advanced: true },
  ],
});
