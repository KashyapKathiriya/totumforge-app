import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-joiner",
  ref: "IMG-19",
  name: "Join images",
  description: "Put pictures side by side or one below another",
  category: "images",
  aliases: ["merge images", "combine photos", "stitch", "collage", "side by side"],
  layout: "files",
  network: "none",
  limits: "Up to 100 pictures",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "Two or more pictures, in order",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "together",
      min: 2,
    },
  ],
  options: [
    {
      id: "direction",
      type: "choice",
      label: "Place them",
      default: "row",
      choices: [
        { value: "row", label: "In a row" },
        { value: "column", label: "In a column" },
      ],
    },
    {
      id: "align",
      type: "choice",
      label: "Align",
      default: "center",
      choices: [
        { value: "start", label: "Start" },
        { value: "center", label: "Middle" },
        { value: "end", label: "End" },
      ],
    },
    { id: "match", type: "switch", label: "Make them the same height or width", default: true },
    { id: "gap", type: "range", label: "Space between", default: 0, min: -2000, max: 2000, unit: "px", typed: true, hint: "Below 0 they overlap" },
    { id: "background", type: "color", label: "Background", default: "#ffffff" },
    { id: "clear", type: "switch", label: "See-through background", default: false, when: { option: "format", is: ["png", "webp"] } },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "png",
      choices: [
        { value: "png", label: "PNG" },
        { value: "jpeg", label: "JPEG" },
        { value: "webp", label: "WebP" },
      ],
    },
  ],
});
