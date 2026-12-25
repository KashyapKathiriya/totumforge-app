import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "model-chat",
  ref: "AI-15",
  name: "Chat with a model",
  description: "Talk to your own local or cloud model",
  category: "ai",
  aliases: ["ai chat", "ollama", "lm studio", "llm", "assistant", "openai"],
  layout: "view",
  network: "data",
  sensitive: true,
  inputs: [],
  options: [],
});
