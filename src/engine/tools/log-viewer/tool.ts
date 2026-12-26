import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "log-viewer",
  ref: "DAT-17",
  name: "Log viewer",
  description: "Filter large logs by level, text and time",
  category: "data",
  aliases: ["log file", "log analyzer", "tail", "server logs", "log filter"],
  layout: "view",
  network: "none",
  limits: "Files up to 1 GB",
  inputs: [],
  options: [
    { id: "search", type: "text", label: "Search", default: "" },
    { id: "regex", type: "switch", label: "Regular expression", default: false },
    { id: "levels", type: "text", label: "Levels", default: "" },
    { id: "from", type: "text", label: "From time", default: "" },
    { id: "to", type: "text", label: "To time", default: "" },
    { id: "page", type: "range", label: "Page", default: 0, min: 0, max: 100000, typed: true },
  ],
});
