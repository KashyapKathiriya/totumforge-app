import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "cgpa-calculator",
  ref: "CAL-31",
  name: "CGPA to percentage",
  description: "Convert CGPA to percentage and back",
  category: "calculate",
  aliases: ["cgpa calculator", "sgpa to percentage", "percentage to cgpa", "marks percentage"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "way",
      type: "choice",
      label: "Convert",
      default: "percent",
      choices: [
        { value: "percent", label: "CGPA to %" },
        { value: "cgpa", label: "% to CGPA" },
      ],
    },
    { id: "value", type: "text", label: "Your CGPA or percentage", default: "8.2" },
    {
      id: "formula",
      type: "choice",
      label: "Formula your university uses",
      default: "9.5",
      choices: [
        { value: "9.5", label: "CGPA × 9.5" },
        { value: "10", label: "CGPA × 10" },
        { value: "minus", label: "(CGPA − 0.75) × 10" },
      ],
      hint: "Universities differ, so check yours",
    },
  ],
});
