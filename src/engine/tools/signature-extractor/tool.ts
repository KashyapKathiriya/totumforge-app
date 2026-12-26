import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "signature-extractor",
  ref: "IMG-36",
  name: "Signature extractor",
  description: "Lift a signature off a photo of paper",
  category: "images",
  aliases: ["signature transparent", "extract signature", "sign png", "remove paper background", "signature svg"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 16 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Photos",
      hint: "A photo or scan of dark ink on plain light paper",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    { id: "threshold", type: "range", label: "Threshold", default: 25, min: 3, max: 80, unit: "%", hint: "Lower keeps fainter strokes" },
    {
      id: "ink",
      type: "choice",
      label: "Ink color",
      default: "keep",
      choices: [
        { value: "keep", label: "As written" },
        { value: "black", label: "Black" },
        { value: "blue", label: "Blue" },
        { value: "custom", label: "Other" },
      ],
    },
    { id: "color", type: "color", label: "Color", default: "#1a3a9e", when: { option: "ink", is: ["custom"] } },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "png",
      choices: [
        { value: "png", label: "PNG" },
        { value: "svg", label: "SVG" },
      ],
    },
    { id: "trim", type: "switch", label: "Cut to the signature", default: true },
  ],
  sensitive: true,
});
