import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-counter",
  ref: "TXT-01",
  name: "Word counter",
  description: "Count words, characters, sentences and reading time",
  category: "text",
  aliases: ["count words", "characters", "letters", "reading time", "word count"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste or type text",
      sample: "A good tool disappears into the work. You notice the cut, not the blade.\n\nKeep the edge sharp and the bench clear.",
    },
  ],
  options: [{ id: "speed", type: "range", label: "Reading speed", default: 230, min: 100, max: 600, unit: "wpm" }],
});
