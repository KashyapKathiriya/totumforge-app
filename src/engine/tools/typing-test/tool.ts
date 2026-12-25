import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "typing-test",
  ref: "DAY-19",
  name: "Typing test",
  description: "Measure your typing speed and accuracy",
  category: "everyday",
  aliases: ["typing speed", "wpm", "words per minute", "keyboard practice"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
