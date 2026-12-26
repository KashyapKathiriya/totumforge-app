import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-compare",
  ref: "IMG-22",
  name: "Compare images",
  description: "Find what changed between two pictures",
  category: "images",
  aliases: ["image diff", "pixel difference", "visual diff", "compare photos", "spot the difference"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 25 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Two images",
      hint: "The older picture first, then the newer",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "together",
      min: 2,
    },
  ],
  options: [
    {
      id: "view",
      type: "choice",
      label: "Show",
      default: "difference",
      choices: [
        { value: "difference", label: "Differences" },
        { value: "side", label: "Side by side" },
        { value: "overlay", label: "Overlay" },
        { value: "split", label: "Split" },
      ],
    },
    { id: "tolerance", type: "range", label: "Ignore small changes", default: 8, min: 0, max: 128, hint: "Raise it for JPEG photos" },
    { id: "mix", type: "range", label: "Newer picture", default: 50, min: 0, max: 100, unit: "%", when: { option: "view", is: ["overlay"] } },
    { id: "split", type: "range", label: "Split at", default: 50, min: 0, max: 100, unit: "%", when: { option: "view", is: ["split"] } },
  ],
});
