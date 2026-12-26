import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "compare-folders",
  ref: "FIL-09",
  name: "Compare folders",
  description: "See which files were added, removed or changed",
  category: "files",
  aliases: ["folder diff", "directory compare", "sync check", "compare directories"],
  layout: "view",
  network: "none",
  limits: "Up to 20,000 files and 6 GB",
  inputs: [],
  options: [{ id: "split", type: "range", label: "Files in the first folder", default: 0, min: 0, max: 20000, typed: true }],
});
