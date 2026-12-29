import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "retrospective-board",
  ref: "DIA-09",
  name: "Retrospective board",
  description: "Collect what went well, what did not and what to try next",
  category: "diagram",
  aliases: ["retro", "sprint retrospective", "agile retro", "start stop continue"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
