import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "summarize-text",
  ref: "AI-05",
  name: "Summarize text",
  description: "Shorten long text with a model you connect",
  category: "ai",
  aliases: ["summary", "summarise", "tldr", "shorten", "ollama"],
  layout: "view",
  network: "data",
  sensitive: true,
  inputs: [],
  options: [],
});
