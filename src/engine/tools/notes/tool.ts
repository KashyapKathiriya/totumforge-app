import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "notes",
  ref: "TXT-25",
  name: "Notes",
  description: "Plain notes in tabs, saved on this device as you type",
  category: "text",
  aliases: ["notepad", "scratchpad", "memo", "jot", "autosave"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
