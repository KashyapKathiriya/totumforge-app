import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "meme-maker",
  ref: "IMG-27",
  name: "Meme maker",
  description: "Put bold outlined text on a picture",
  category: "images",
  aliases: ["meme generator", "caption image", "impact text", "text on photo"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Picture",
      hint: "PNG, JPEG or WebP",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    { id: "top", type: "text", label: "Top text", default: "When the glue dries" },
    { id: "bottom", type: "text", label: "Bottom text", default: "before the clamps are on" },
    { id: "boxes", type: "text", label: "More text boxes", default: "", placeholder: "50 40 words; 20 70 more", hint: "Across %, down %, words" },
    { id: "size", type: "range", label: "Text size", default: 9, min: 2, max: 25, unit: "%" },
    {
      id: "font",
      type: "choice",
      label: "Font",
      default: "impact",
      choices: [
        { value: "impact", label: "Impact" },
        { value: "sans", label: "Sans" },
        { value: "serif", label: "Serif" },
        { value: "mono", label: "Mono" },
      ],
    },
    { id: "upper", type: "switch", label: "All capitals", default: true },
    { id: "color", type: "color", label: "Text color", default: "#ffffff" },
    { id: "outline", type: "range", label: "Outline", default: 7, min: 0, max: 15 },
    { id: "outlineColor", type: "color", label: "Outline color", default: "#000000" },
  ],
});
