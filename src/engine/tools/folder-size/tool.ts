import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "folder-size",
  ref: "FIL-06",
  name: "Folder size map",
  description: "See what takes up the space in a folder",
  category: "files",
  aliases: ["disk usage", "treemap", "largest files", "folder analyzer", "space used"],
  layout: "view",
  network: "none",
  limits: "Up to 100,000 files",
  inputs: [],
  options: [],
});
