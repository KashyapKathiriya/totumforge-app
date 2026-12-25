import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "flashcards",
  ref: "DAY-18",
  name: "Flashcards",
  description: "Study cards from a CSV with spaced repetition",
  category: "everyday",
  aliases: ["flash cards", "spaced repetition", "anki", "study cards", "memorize"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
