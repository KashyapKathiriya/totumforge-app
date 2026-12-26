import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-converter",
  ref: "IMG-01",
  name: "Image converter",
  description: "Convert and compress PNG, JPEG and WebP images",
  category: "images",
  aliases: ["png to webp", "jpg to png", "webp to jpg", "compress image", "photo", "jpeg", "avif to png"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "PNG, JPEG, WebP, AVIF, BMP, or the first frame of a GIF",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic", "image/svg+xml"],
      run: "each",
    },
  ],
  options: [
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "webp",
      choices: [
        { value: "webp", label: "WebP" },
        { value: "jpeg", label: "JPEG" },
        { value: "png", label: "PNG" },
      ],
    },
    { id: "quality", type: "range", label: "Quality", default: 80, min: 10, max: 100, unit: "%", when: { option: "format", is: ["webp", "jpeg"] } },
    {
      id: "background",
      type: "color",
      label: "Fill transparent areas",
      default: "#ffffff",
      when: { option: "format", is: ["jpeg"] },
      hint: "JPEG cannot store transparency",
    },
  ],
});
