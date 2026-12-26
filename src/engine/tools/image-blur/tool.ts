import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-blur",
  ref: "IMG-16",
  name: "Blur and pixelate",
  description: "Hide faces, names or numbers in a picture",
  category: "images",
  aliases: ["blur image", "pixelate", "censor", "redact screenshot", "hide face", "mosaic"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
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
      id: "effect",
      type: "choice",
      label: "Hide with",
      default: "pixelate",
      choices: [
        { value: "pixelate", label: "Pixels" },
        { value: "blur", label: "Blur" },
        { value: "solid", label: "Solid fill" },
      ],
      hint: "Only solid fill is safe for passwords and other secrets",
    },
    {
      id: "areas",
      type: "text",
      label: "Areas",
      default: "25%, 25%, 50%, 50%",
      placeholder: "left, top, width, height; next area",
      hint: "Left, top, width, height in pixels or %. Split areas with ;",
    },
    {
      id: "strength",
      type: "range",
      label: "Strength",
      default: 15,
      min: 3,
      max: 50,
      unit: "%",
      when: { option: "effect", is: ["pixelate", "blur"] },
    },
    { id: "color", type: "color", label: "Fill", default: "#000000", when: { option: "effect", is: ["solid"] } },
  ],
});
