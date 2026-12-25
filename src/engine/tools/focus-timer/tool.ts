import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "focus-timer",
  ref: "DAY-05",
  name: "Focus timer",
  description: "Work and break in cycles, and count the day's sessions",
  category: "everyday",
  aliases: ["pomodoro", "focus", "break timer", "productivity"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
