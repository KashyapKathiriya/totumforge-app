import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "color-replace",
  ref: "IMG-30",
  name: "Color replace",
  description: "Swap one color in a picture or make it see-through",
  category: "images",
  aliases: ["change color", "make color transparent", "remove white background", "recolor"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "PNG, JPEG or WebP",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "pick",
      type: "choice",
      label: "Color to replace",
      default: "corner",
      choices: [
        { value: "corner", label: "Top left pixel" },
        { value: "point", label: "At a point" },
        { value: "color", label: "A color" },
      ],
    },
    { id: "from", type: "color", label: "Old color", default: "#ffffff", when: { option: "pick", is: ["color"] } },
    { id: "pointX", type: "range", label: "Across", default: 50, min: 0, max: 100, unit: "%", when: { option: "pick", is: ["point"] } },
    { id: "pointY", type: "range", label: "Down", default: 50, min: 0, max: 100, unit: "%", when: { option: "pick", is: ["point"] } },
    {
      id: "mode",
      type: "choice",
      label: "Make it",
      default: "transparent",
      choices: [
        { value: "transparent", label: "See-through" },
        { value: "color", label: "Another color" },
      ],
    },
    { id: "to", type: "color", label: "New color", default: "#2f7de1", when: { option: "mode", is: ["color"] } },
    { id: "tolerance", type: "range", label: "Tolerance", default: 12, min: 0, max: 100 },
    { id: "softness", type: "range", label: "Soft edge", default: 8, min: 0, max: 100 },
    { id: "connected", type: "switch", label: "Only the touching area", default: false, when: { option: "pick", is: ["corner", "point"] } },
    { id: "shading", type: "switch", label: "Keep light and dark", default: true, when: { option: "mode", is: ["color"] } },
  ],
});
