import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "convert-anything",
  ref: "ALL-01",
  name: "Convert anything",
  description: "Drop any file and pick what to turn it into",
  category: "convert",
  aliases: ["file converter", "universal converter", "convert file", "format converter", "change file type", "any to any"],
  layout: "view",
  network: "none",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "Files", hint: "Documents, sheets, data, pictures, subtitles, maps and archives", accept: [], run: "each" }],
  options: [{ id: "to", type: "text", label: "Turn into", default: "pdf" }],
});
