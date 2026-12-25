import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "translate-text",
  ref: "AI-04",
  name: "Translate text",
  description: "Translate with a model you connect",
  category: "ai",
  aliases: ["translator", "translation", "language", "ollama"],
  layout: "view",
  network: "data",
  sensitive: true,
  inputs: [],
  options: [],
});
