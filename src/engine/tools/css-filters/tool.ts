import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "css-filters",
  ref: "DSN-14",
  name: "CSS filter editor",
  description: "Filters, backdrop blur and blend modes",
  category: "design",
  aliases: ["backdrop filter", "blend mode", "blur", "drop shadow", "image effects"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
