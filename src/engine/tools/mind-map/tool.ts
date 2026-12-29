import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "mind-map",
  ref: "DIA-01",
  name: "Mind map",
  description: "Draw ideas as branches, by keyboard or as an outline",
  category: "diagram",
  aliases: ["mindmap", "mind map maker", "brainstorm", "concept map", "idea map", "freemind", "opml", "xmind alternative"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
