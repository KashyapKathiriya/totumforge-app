import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "gif-maker",
  ref: "IMG-23",
  name: "GIF maker",
  description: "Turn pictures into an animated GIF",
  category: "images",
  aliases: ["make gif", "animation", "images to gif", "animated gif"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Frames",
      hint: "Two or more pictures, in the order they play",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "together",
      min: 2,
      fields: [{ id: "time", type: "text", label: "Time (ms)", default: "", placeholder: "Same" }],
    },
  ],
  options: [
    { id: "time", type: "range", label: "Time per frame", default: 500, min: 20, max: 10_000, unit: "ms", typed: true },
    { id: "width", type: "range", label: "Widest", default: 480, min: 16, max: 1920, unit: "px", typed: true },
    {
      id: "loop",
      type: "choice",
      label: "Play",
      default: "forever",
      choices: [
        { value: "forever", label: "Forever" },
        { value: "once", label: "Once" },
        { value: "times", label: "Several times" },
      ],
    },
    { id: "times", type: "range", label: "Times", default: 3, min: 2, max: 100, when: { option: "loop", is: ["times"] } },
    {
      id: "order",
      type: "choice",
      label: "Order",
      default: "forward",
      choices: [
        { value: "forward", label: "As listed" },
        { value: "reverse", label: "Reversed" },
        { value: "bounce", label: "Back and forth" },
      ],
    },
    {
      id: "fit",
      type: "choice",
      label: "When shapes differ",
      default: "contain",
      choices: [
        { value: "contain", label: "Show all of it" },
        { value: "cover", label: "Fill and crop" },
      ],
    },
    { id: "transparent", type: "switch", label: "Keep see-through areas", default: false },
    { id: "background", type: "color", label: "Background", default: "#ffffff" },
    { id: "dither", type: "switch", label: "Smoother color blends", default: true, hint: "Makes a larger file" },
  ],
});
