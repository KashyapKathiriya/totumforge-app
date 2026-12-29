import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "eisenhower-matrix",
  ref: "DIA-08",
  name: "Eisenhower matrix",
  description: "Sort tasks by what is urgent and what is important",
  category: "diagram",
  aliases: ["priority matrix", "urgent important matrix", "eisenhower box", "time management matrix"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
