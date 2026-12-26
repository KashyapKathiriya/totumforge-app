import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "find-duplicates",
  ref: "FIL-05",
  name: "Find duplicates",
  description: "Find files with the same content",
  category: "files",
  aliases: ["duplicate files", "dedupe files", "same files", "duplicate finder"],
  layout: "view",
  network: "none",
  limits: "Up to 20,000 files and 4 GB read",
  inputs: [],
  options: [],
});
