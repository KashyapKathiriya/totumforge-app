import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "world-clock",
  ref: "DAY-06",
  name: "World clock",
  description: "The time in your saved cities, with day and night",
  category: "everyday",
  aliases: ["time zones", "city time", "clock", "what time is it"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
