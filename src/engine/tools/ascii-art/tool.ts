import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ascii-art",
  ref: "TXT-22",
  name: "ASCII art",
  description: "Banner letters, boxes and code comments",
  category: "text",
  aliases: ["banner text", "figlet", "text box", "comment header", "big letters"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "text", kind: "text", label: "Text", placeholder: "A word or two", sample: "Workshop", format: "code" }],
  options: [
    { id: "banner", type: "switch", label: "Banner letters", default: true },
    {
      id: "fill",
      type: "choice",
      label: "Drawn with",
      default: "hash",
      when: { option: "banner", is: [true] },
      choices: [
        { value: "hash", label: "#" },
        { value: "letters", label: "Itself" },
        { value: "blocks", label: "Blocks" },
        { value: "half", label: "Small" },
      ],
    },
    { id: "width", type: "range", label: "Widest line", default: 80, min: 20, max: 200, unit: "columns", when: { option: "banner", is: [true] } },
    {
      id: "frame",
      type: "choice",
      label: "Box",
      default: "none",
      choices: [
        { value: "none", label: "None" },
        { value: "plain", label: "+ - |" },
        { value: "single", label: "Single line" },
        { value: "double", label: "Double line" },
        { value: "round", label: "Rounded" },
        { value: "stars", label: "Stars" },
      ],
    },
    {
      id: "comment",
      type: "choice",
      label: "Comment",
      default: "none",
      choices: [
        { value: "none", label: "None" },
        { value: "slash", label: "//" },
        { value: "hash", label: "#" },
        { value: "dash", label: "--" },
        { value: "block", label: "/* */" },
        { value: "html", label: "<!-- -->" },
      ],
    },
  ],
});
