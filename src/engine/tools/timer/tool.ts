import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "timer",
  ref: "DAY-04",
  name: "Timer",
  description: "Several countdowns and stopwatches with laps and sound",
  category: "everyday",
  aliases: ["countdown", "stopwatch", "alarm", "lap timer"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
