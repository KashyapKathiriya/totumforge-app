import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "org-chart",
  ref: "DIA-06",
  name: "Org chart maker",
  description: "Draw who reports to whom, or build it from a CSV or Excel list",
  category: "diagram",
  aliases: ["organization chart", "organisation chart", "organogram", "reporting structure", "team chart", "hierarchy chart"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
