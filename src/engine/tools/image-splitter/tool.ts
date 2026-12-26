import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-splitter",
  ref: "IMG-20",
  name: "Split image",
  description: "Cut a picture into a grid, slices or slides",
  category: "images",
  aliases: ["cut into grid", "tile image", "carousel", "instagram grid", "slice screenshot"],
  layout: "files",
  network: "none",
  limits: "Up to 200 pieces from a picture of at most 100 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "PNG, JPEG, WebP, AVIF, BMP, or the first frame of a GIF",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Cut into",
      default: "grid",
      choices: [
        { value: "grid", label: "Grid" },
        { value: "slices", label: "Slices" },
        { value: "carousel", label: "Carousel" },
      ],
    },
    { id: "columns", type: "range", label: "Columns", default: 3, min: 1, max: 20, when: { option: "mode", is: ["grid"] } },
    { id: "rows", type: "range", label: "Rows", default: 3, min: 1, max: 20, when: { option: "mode", is: ["grid"] } },
    {
      id: "slice",
      type: "range",
      label: "Height of a slice",
      default: 1000,
      min: 50,
      max: 20_000,
      unit: "px",
      typed: true,
      when: { option: "mode", is: ["slices"] },
    },
    { id: "slides", type: "range", label: "Slides", default: 3, min: 2, max: 20, when: { option: "mode", is: ["carousel"] } },
    {
      id: "shape",
      type: "choice",
      label: "Slide shape",
      default: "4:5",
      when: { option: "mode", is: ["carousel"] },
      choices: [
        { value: "4:5", label: "4:5" },
        { value: "1:1", label: "Square" },
        { value: "9:16", label: "9:16" },
      ],
    },
  ],
});
