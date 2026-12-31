import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "notes",
  ref: "TXT-25",
  name: "Notes",
  description: "Markdown notes in tabs, with links between them, saved on this device",
  category: "text",
  aliases: ["notepad", "scratchpad", "memo", "jot", "autosave"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
