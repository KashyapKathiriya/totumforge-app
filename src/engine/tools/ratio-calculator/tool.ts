import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ratio-calculator",
  ref: "CAL-09",
  name: "Ratio and aspect ratio",
  description: "Simplify a ratio and scale it to a new size",
  category: "calculate",
  aliases: ["aspect ratio", "resolution", "16:9", "scale size", "proportion"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "ratio", kind: "text", label: "Ratio or size", placeholder: "1920 x 1080 or 16:9", sample: "1920 x 1080", field: "text" },
    {
      id: "target",
      kind: "text",
      label: "New width or height",
      placeholder: "1280w or 720h (optional)",
      sample: "1280w",
      field: "text",
      optional: true,
    },
  ],
  options: [],
});
