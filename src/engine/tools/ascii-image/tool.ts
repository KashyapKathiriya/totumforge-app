import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "ascii-image",
  ref: "IMG-32",
  name: "ASCII image",
  description: "Turn a picture into art made of text characters",
  category: "images",
  aliases: ["ascii art", "image to text art", "ansi art"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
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
    { id: "width", type: "range", label: "Width", default: 80, min: 10, max: 400, unit: "characters", typed: true },
    {
      id: "set",
      type: "choice",
      label: "Characters",
      default: "standard",
      choices: [
        { value: "standard", label: "Standard" },
        { value: "detailed", label: "Detailed" },
        { value: "blocks", label: "Blocks" },
        { value: "custom", label: "Your own" },
      ],
    },
    { id: "custom", type: "text", label: "Light to heavy", default: " .oO@", mono: true, when: { option: "set", is: ["custom"] } },
    { id: "invert", type: "switch", label: "For dark text on light", default: false },
    {
      id: "color",
      type: "choice",
      label: "Color",
      default: "none",
      choices: [
        { value: "none", label: "Plain text" },
        { value: "ansi", label: "Terminal color codes" },
        { value: "html", label: "Color web page" },
      ],
    },
  ],
});
