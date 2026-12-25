import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "decision-matrix",
  ref: "DAY-09",
  name: "Decision matrix",
  description: "Rank choices by weighted scores and test them",
  category: "everyday",
  aliases: ["weighted scoring", "compare options", "pugh matrix", "decision making", "weighted decision"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "table",
      kind: "text",
      label: "Scores",
      placeholder: "Choice,Cost (lower),Quality\nWeight,3,5\nFirst,4,3",
      sample: "Workshop,Rent (lower),Space,Light,Distance (lower)\nWeight,5,3,2,4\nOld mill,3,5,4,4\nHigh street,5,2,3,1\nFarm barn,2,4,2,5",
      format: "code",
    },
  ],
  options: [
    { id: "sensitivity", type: "switch", label: "Show what would change the winner", default: true },
    {
      id: "as",
      type: "choice",
      label: "Make",
      default: "markdown",
      choices: [
        { value: "markdown", label: "Markdown" },
        { value: "csv", label: "CSV" },
      ],
    },
  ],
});
