import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-palette",
  ref: "DSN-04",
  name: "Palette from image",
  description: "Find the main colors in a picture",
  category: "design",
  aliases: ["colors from photo", "extract colors", "dominant color", "color picker image"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "PNG, JPEG, WebP, AVIF, GIF or BMP",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    { id: "count", type: "range", label: "Colors", default: 6, min: 2, max: 16 },
    {
      id: "export",
      type: "choice",
      label: "Export as",
      default: "list",
      choices: [
        { value: "list", label: "List with shares" },
        { value: "css", label: "CSS variables" },
        { value: "tailwind", label: "Tailwind theme" },
        { value: "json", label: "Design tokens" },
      ],
    },
  ],
});
