import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "slug-generator",
  ref: "TXT-12",
  name: "Slug generator",
  description: "Turn titles into clean web addresses",
  category: "text",
  aliases: ["slugify", "url slug", "permalink", "file name", "transliterate"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Titles",
      placeholder: "One title on each line",
      sample: "Crème brûlée & other desserts!\nHow to sharpen a chisel (2026 guide)",
    },
  ],
  options: [
    {
      id: "separator",
      type: "choice",
      label: "Between words",
      default: "-",
      choices: [
        { value: "-", label: "Dash" },
        { value: "_", label: "Underscore" },
        { value: ".", label: "Dot" },
      ],
    },
    { id: "lower", type: "switch", label: "Lowercase", default: true },
    { id: "length", type: "range", label: "Longest", default: 80, min: 8, max: 200, typed: true },
  ],
  commands: [{ name: "slug" }],
});
