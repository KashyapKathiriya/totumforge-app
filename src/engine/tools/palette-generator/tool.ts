import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "palette-generator",
  ref: "DSN-03",
  name: "Palette generator",
  description: "Build color harmonies and tints from one color",
  category: "design",
  aliases: ["color palette", "color scheme", "tints", "shades", "design tokens"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "color", kind: "text", label: "Base color", placeholder: "#6b4eff", sample: "#6b4eff", field: "color" }],
  options: [
    {
      id: "harmony",
      type: "choice",
      label: "Harmony",
      default: "analogous",
      choices: [
        { value: "analogous", label: "Analogous" },
        { value: "complementary", label: "Complementary" },
        { value: "split", label: "Split complementary" },
        { value: "triadic", label: "Triadic" },
        { value: "tetradic", label: "Tetradic" },
        { value: "monochrome", label: "One hue" },
      ],
    },
    { id: "tints", type: "switch", label: "Tints and shades", default: false },
    { id: "locked", type: "text", label: "Colors to keep", default: "", mono: true, placeholder: "#222222, #f5f5f5" },
    {
      id: "export",
      type: "choice",
      label: "Export as",
      default: "list",
      choices: [
        { value: "list", label: "List" },
        { value: "css", label: "CSS variables" },
        { value: "tailwind", label: "Tailwind theme" },
        { value: "json", label: "Design tokens" },
        { value: "svg", label: "Swatch picture" },
      ],
    },
  ],
});
