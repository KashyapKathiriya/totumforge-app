import { ANY_FILE } from "../../core/any-file";
import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "identify-file",
  ref: "FIL-03",
  name: "Identify file",
  description: "Find a file's real type from its content",
  category: "files",
  aliases: ["file type", "mime type", "magic number", "what is this file", "file signature"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "Files", hint: "Files of any kind", accept: ANY_FILE, run: "each" }],
  options: [],
});
