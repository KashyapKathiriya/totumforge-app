import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "color-converter",
  ref: "DSN-01",
  name: "Color converter",
  description: "Turn a color into HEX, RGB, HSL, OKLCH, CMYK and more",
  category: "design",
  aliases: ["hex to rgb", "rgb to hex", "color picker", "hsl", "oklch", "cmyk", "color name", "contrast"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "color",
      kind: "text",
      label: "Color",
      placeholder: "#6b4eff, rgb(107 78 255), oklch(0.55 0.24 283) or teal",
      sample: "#6b4eff",
      field: "color",
    },
  ],
  options: [],
  commands: [{ name: "color" }],
});
