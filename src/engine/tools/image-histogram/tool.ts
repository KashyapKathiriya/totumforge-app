import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-histogram",
  ref: "IMG-31",
  name: "Histogram and image info",
  description: "See size, bit depth, channels and color spread",
  category: "images",
  aliases: ["histogram", "image dimensions", "bit depth", "image info", "exposure check"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "PNG, JPEG, WebP, GIF, BMP or AVIF",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [],
});
