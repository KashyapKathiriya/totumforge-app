import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "whiteboard",
  ref: "DSN-19",
  name: "Whiteboard",
  description: "Draw shapes and connectors, save PNG or SVG",
  category: "diagram",
  aliases: ["diagram", "flowchart", "sketch", "drawing board"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
