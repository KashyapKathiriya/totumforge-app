import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-analyzer",
  ref: "TXT-07",
  name: "Text analyzer",
  description: "See reading ease, repeated words and phrases",
  category: "text",
  aliases: ["word frequency", "readability", "keyword density", "flesch", "phrases"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste an article or a draft",
      sample: "A sharp tool is a safe tool. A sharp tool cuts where you point it. Keep every tool sharp, and keep the bench clear.",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "length",
      type: "choice",
      label: "Count",
      default: "1",
      choices: [
        { value: "1", label: "Single words" },
        { value: "2", label: "Pairs" },
        { value: "3", label: "Three words" },
      ],
    },
    { id: "common", type: "switch", label: "Skip common words", default: true },
  ],
});
