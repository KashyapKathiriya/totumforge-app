import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "green-screen",
  ref: "IMG-35",
  name: "Green screen remover",
  description: "Cut out a green or blue screen behind a subject",
  category: "images",
  aliases: ["chroma key", "remove green background", "blue screen", "keying", "background remover", "remove background"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "Photos taken in front of a screen",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "key",
      type: "choice",
      label: "Screen color",
      default: "auto",
      choices: [
        { value: "auto", label: "Find it" },
        { value: "green", label: "Green" },
        { value: "blue", label: "Blue" },
        { value: "color", label: "Pick" },
      ],
    },
    { id: "color", type: "color", label: "Color", default: "#00b140", when: { option: "key", is: ["color"] } },
    { id: "tolerance", type: "range", label: "Tolerance", default: 30, min: 0, max: 100 },
    { id: "softness", type: "range", label: "Edge softness", default: 25, min: 0, max: 100 },
    { id: "spill", type: "range", label: "Remove color spill", default: 80, min: 0, max: 100, unit: "%" },
    {
      id: "behind",
      type: "choice",
      label: "Behind the subject",
      default: "none",
      choices: [
        { value: "none", label: "See-through" },
        { value: "color", label: "A color" },
      ],
    },
    { id: "background", type: "color", label: "Background", default: "#ffffff", when: { option: "behind", is: ["color"] } },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "png",
      choices: [
        { value: "png", label: "PNG" },
        { value: "webp", label: "WebP" },
        { value: "jpeg", label: "JPEG" },
      ],
    },
  ],
});
