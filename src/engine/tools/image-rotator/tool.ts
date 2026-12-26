import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-rotator",
  ref: "IMG-07",
  name: "Rotate and flip image",
  description: "Turn or mirror photos and fix sideways ones",
  category: "images",
  aliases: ["rotate photo", "flip image", "mirror", "straighten", "auto orient", "turn picture"],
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
      id: "turn",
      type: "choice",
      label: "Turn clockwise",
      default: "90",
      choices: [
        { value: "0", label: "None" },
        { value: "90", label: "90°" },
        { value: "180", label: "180°" },
        { value: "270", label: "270°" },
        { value: "free", label: "Any angle" },
      ],
      hint: "Sideways camera photos are set upright first",
    },
    { id: "angle", type: "range", label: "Angle", default: 3, min: -180, max: 180, unit: "°", when: { option: "turn", is: ["free"] } },
    { id: "horizontal", type: "switch", label: "Mirror left to right", default: false },
    { id: "vertical", type: "switch", label: "Mirror top to bottom", default: false },
    { id: "background", type: "color", label: "Corners in JPEG", default: "#ffffff", advanced: true },
  ],
});
