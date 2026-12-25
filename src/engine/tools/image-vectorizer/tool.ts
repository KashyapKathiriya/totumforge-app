import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-vectorizer",
  ref: "IMG-28",
  name: "Image to vector",
  description: "Trace a logo or drawing into an SVG",
  category: "images",
  aliases: ["vectorize", "png to svg", "jpg to svg", "trace bitmap"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Picture",
      hint: "Logos, icons and drawings work best",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Mode",
      default: "color",
      choices: [
        { value: "color", label: "Color" },
        { value: "bw", label: "Black and white" },
      ],
    },
    { id: "colors", type: "range", label: "Colors", default: 8, min: 2, max: 48, when: { option: "mode", is: ["color"] } },
    { id: "threshold", type: "range", label: "Threshold", default: 128, min: 1, max: 255, when: { option: "mode", is: ["bw"] } },
    { id: "detail", type: "range", label: "Detail", default: 7, min: 1, max: 10 },
    { id: "smoothing", type: "range", label: "Smoothing", default: 40, min: 0, max: 100 },
  ],
});
