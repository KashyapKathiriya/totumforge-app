import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "git-reference",
  ref: "DEV-47",
  name: "Git command finder",
  description: "Say what you want to do, get the git commands",
  category: "developer",
  aliases: ["git commands", "git help", "git cheat sheet", "undo commit", "git reference"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "task", kind: "text", field: "text", label: "Task", placeholder: "undo last commit", sample: "undo last commit" }],
  options: [],
});
