import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-upscaler",
  ref: "IMG-40",
  name: "Image upscaler",
  description: "Double a small picture's width and height",
  category: "images",
  aliases: ["upscale image", "enhance photo", "enlarge image", "increase resolution", "ai upscale", "sharpen small photo"],
  layout: "files",
  network: "assets",
  asset: { name: "Upscaling model", size: "about 8 MB", from: "huggingface.co" },
  limits: "Pictures up to 1 megapixel. A large one takes several minutes",
  manual: true,
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Small pictures",
      hint: "PNG, JPEG or WebP up to 1 megapixel",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [],
});
