import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "table-join",
  ref: "DAT-05",
  name: "Table join",
  description: "Match two tables on shared columns",
  category: "data",
  aliases: ["join csv", "merge tables", "vlookup", "lookup", "inner join", "left join"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "left",
      kind: "text",
      label: "First table",
      placeholder: "CSV or cells, with headings",
      sample: "customer_id,name\n101,Ada Park\n102,Ben Ode\n103,Cy Moss",
      format: "code",
    },
    {
      id: "right",
      kind: "text",
      label: "Second table",
      placeholder: "CSV or cells, with headings",
      sample: "customer_id,order,total\n101,A-17,42.50\n103,A-18,9.00\n101,A-19,13.20\n104,A-20,77.00",
      format: "code",
    },
  ],
  options: [
    {
      id: "type",
      type: "choice",
      label: "Keep",
      default: "left",
      choices: [
        { value: "inner", label: "Matches only" },
        { value: "left", label: "All of the first" },
        { value: "right", label: "All of the second" },
        { value: "full", label: "Everything" },
        { value: "unmatched", label: "Unmatched only" },
      ],
    },
    { id: "keys", type: "text", label: "Match columns", default: "", placeholder: "id=customer_id", hint: "Empty uses the first shared heading" },
    { id: "anyCase", type: "switch", label: "Ignore capitals", default: false },
  ],
});
