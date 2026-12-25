import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "lorem-ipsum",
  ref: "TXT-14",
  name: "Lorem ipsum",
  description: "Make placeholder text for a layout",
  category: "text",
  aliases: ["placeholder text", "dummy text", "filler text", "lipsum"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "unit",
      type: "choice",
      label: "Make",
      default: "paragraphs",
      choices: [
        { value: "paragraphs", label: "Paragraphs" },
        { value: "sentences", label: "Sentences" },
        { value: "words", label: "Words" },
        { value: "list", label: "List items" },
      ],
    },
    { id: "count", type: "range", label: "How many", default: 3, min: 1, max: 100 },
    { id: "classic", type: "switch", label: "Start with “Lorem ipsum”", default: true },
    { id: "html", type: "switch", label: "As HTML", default: false, when: { option: "unit", is: ["paragraphs", "list"] } },
  ],
  commands: [{ name: "lorem", argument: "count" }],
});
