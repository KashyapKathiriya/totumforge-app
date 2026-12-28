import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-compressor",
  ref: "IMG-05",
  name: "Compress image",
  description: "Shrink photos to a target size or quality",
  category: "images",
  aliases: ["compress image", "compress jpeg", "reduce file size", "under 100 kb", "optimize photo", "smaller image", "resize image to kb", "reduce photo size in kb"],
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
      id: "by",
      type: "choice",
      label: "Aim for",
      default: "quality",
      choices: [
        { value: "quality", label: "Quality" },
        { value: "size", label: "Target size" },
      ],
    },
    { id: "quality", type: "range", label: "Quality", default: 75, min: 10, max: 100, unit: "%", when: { option: "by", is: ["quality"] } },
    {
      id: "target",
      type: "range",
      label: "Largest size",
      default: 200,
      min: 5,
      max: 20_000,
      unit: "KB",
      typed: true,
      when: { option: "by", is: ["size"] },
    },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "same",
      choices: [
        { value: "same", label: "Same" },
        { value: "webp", label: "WebP" },
        { value: "jpeg", label: "JPEG" },
      ],
      hint: "PNG is saved as WebP, which can shrink it",
    },
    { id: "background", type: "color", label: "Fill transparent areas in JPEG", default: "#ffffff", advanced: true },
  ],
});
