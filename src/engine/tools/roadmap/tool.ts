import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "roadmap",
  ref: "DIA-04",
  name: "Roadmap maker",
  description: "Lay out what comes when, in lanes for teams or themes",
  category: "diagram",
  aliases: ["product roadmap", "roadmap planner", "swimlane timeline", "release plan", "timeline"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
