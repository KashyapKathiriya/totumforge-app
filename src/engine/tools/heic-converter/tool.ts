import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "heic-converter",
  ref: "IMG-38",
  name: "HEIC to JPG",
  description: "Turn iPhone HEIC photos into JPG or PNG",
  category: "images",
  aliases: ["heic to jpg", "heic to jpeg", "heic to png", "iphone photo", "heif converter", "open heic"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
  inputs: [{ id: "files", kind: "files", label: "HEIC photos", hint: ".heic and .heif photos", accept: ["image/heic"], run: "each" }],
  options: [
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "jpeg",
      choices: [
        { value: "jpeg", label: "JPG" },
        { value: "png", label: "PNG" },
      ],
    },
    { id: "quality", type: "range", label: "Quality", default: 90, min: 40, max: 100, unit: "%", when: { option: "format", is: ["jpeg"] } },
  ],
});
