import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "har-viewer",
  ref: "DEV-42",
  name: "HAR viewer",
  description: "Read a network log and strip its secrets",
  category: "developer",
  aliases: ["har", "network log", "waterfall", "sanitize har", "devtools export"],
  layout: "view",
  network: "none",
  limits: "Logs up to 50 MB and 10,000 requests",
  inputs: [],
  options: [],
});
