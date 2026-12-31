import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "habit-tracker",
  ref: "DAY-51",
  name: "Habit tracker",
  description: "Tick off daily habits and keep your streaks",
  category: "everyday",
  aliases: ["habits", "streak", "daily tracker", "routine", "don't break the chain"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
