import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "screen-recorder",
  ref: "MED-18",
  name: "Screen recorder",
  description: "Record a screen, window or tab",
  category: "media",
  aliases: ["screen capture", "record screen", "screencast"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
