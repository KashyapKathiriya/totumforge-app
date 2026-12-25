import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "screen-density",
  ref: "CAL-19",
  name: "Screen density",
  description: "PPI, physical size and viewing distance",
  category: "calculate",
  aliases: ["ppi calculator", "dpi", "pixel pitch", "retina distance", "monitor size"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "width", type: "text", label: "Width in pixels", default: "2560" },
    { id: "height", type: "text", label: "Height in pixels", default: "1440" },
    { id: "diagonal", type: "text", label: "Diagonal", default: "27" },
    {
      id: "unit",
      type: "choice",
      label: "Lengths in",
      default: "in",
      choices: [
        { value: "in", label: "Inches" },
        { value: "cm", label: "Centimetres" },
      ],
    },
    { id: "distance", type: "text", label: "Viewing distance", default: "28" },
  ],
});
