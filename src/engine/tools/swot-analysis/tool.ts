import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "swot-analysis",
  ref: "DIA-07",
  name: "SWOT analysis",
  description: "Sort strengths, weaknesses, opportunities and threats into four boxes",
  category: "diagram",
  aliases: ["swot", "swot matrix", "swot template"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
