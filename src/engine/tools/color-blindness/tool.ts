import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "color-blindness",
  ref: "DSN-05",
  name: "Color blindness simulator",
  description: "See colors and pictures as color-blind eyes do",
  category: "design",
  aliases: ["color vision", "daltonism", "protanopia", "deuteranopia", "accessibility"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "colors",
      kind: "text",
      label: "Colors or a picture",
      placeholder: "One color on each line, or open a picture",
      sample: "#d62728\n#2ca02c\n#1f77b4\n#ff7f0e",
      format: "code",
      acceptsFile: true,
    },
  ],
  options: [
    {
      id: "type",
      type: "choice",
      label: "Type",
      default: "all",
      choices: [
        { value: "all", label: "All, side by side" },
        { value: "protan", label: "Protanopia" },
        { value: "deutan", label: "Deuteranopia" },
        { value: "tritan", label: "Tritanopia" },
        { value: "mono", label: "No color" },
      ],
    },
    { id: "strength", type: "range", label: "Strength", default: 100, min: 0, max: 100, unit: "%" },
  ],
});
