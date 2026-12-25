import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "placeholder-image",
  ref: "IMG-29",
  name: "Placeholder image",
  description: "Make blank pictures of any size for mockups",
  category: "images",
  aliases: ["dummy image", "placeholder", "mock image", "blank image"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "sizes", kind: "text", label: "Sizes", placeholder: "800x600, one per line", sample: "1200x630", format: "plain" }],
  options: [
    { id: "label", type: "text", label: "Label", default: "", placeholder: "The size" },
    { id: "background", type: "color", label: "Background", default: "#cccccc" },
    { id: "color", type: "color", label: "Text", default: "#333333" },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "svg",
      choices: [
        { value: "svg", label: "SVG" },
        { value: "png", label: "PNG" },
        { value: "jpeg", label: "JPEG" },
        { value: "webp", label: "WebP" },
      ],
    },
  ],
});
