import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "kanban-board",
  ref: "DIA-05",
  name: "Kanban board",
  description: "Move cards between columns, by dragging or by keyboard",
  category: "diagram",
  aliases: ["kanban", "trello alternative", "task board", "to do board", "scrum board"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
