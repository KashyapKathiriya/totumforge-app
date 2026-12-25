import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "code-playground",
  ref: "DEV-33",
  name: "HTML, CSS and JS playground",
  description: "Try web code with a live preview and console",
  category: "developer",
  aliases: ["html editor", "js sandbox", "jsfiddle", "codepen", "live preview"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
