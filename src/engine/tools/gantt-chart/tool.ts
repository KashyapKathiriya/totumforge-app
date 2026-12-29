import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "gantt-chart",
  ref: "DIA-03",
  name: "Gantt chart maker",
  description: "Plan tasks on a timeline where one can wait for another",
  category: "diagram",
  aliases: ["gantt", "project timeline", "project planner", "teamgantt alternative", "schedule maker", "timeline maker"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
