import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "collaborative-whiteboard",
  ref: "DSN-30",
  name: "Team whiteboard",
  description: "Sketch ideas and diagrams by hand, alone or together",
  category: "diagram",
  aliases: ["excalidraw", "collaborative whiteboard", "virtual whiteboard", "brainstorm", "shared drawing"],
  layout: "view",
  network: "shared",
  inputs: [],
  options: [],
});
