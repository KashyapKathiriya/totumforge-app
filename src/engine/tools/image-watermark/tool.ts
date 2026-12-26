import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-watermark",
  ref: "IMG-17",
  name: "Image watermark",
  description: "Put your name or logo on photos",
  category: "images",
  aliases: ["watermark photo", "add logo", "add text to image", "copyright mark", "stamp"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "Pictures to mark. For a logo mark, put the logo first",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "together",
      min: 1,
    },
  ],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Mark with",
      default: "text",
      choices: [
        { value: "text", label: "Text" },
        { value: "logo", label: "First file as logo" },
      ],
    },
    { id: "text", type: "text", label: "Words", default: "© Example Workshop", when: { option: "kind", is: ["text"] } },
    { id: "color", type: "color", label: "Text color", default: "#ffffff", when: { option: "kind", is: ["text"] } },
    {
      id: "position",
      type: "choice",
      label: "Place",
      default: "bottom-right",
      choices: [
        { value: "bottom-right", label: "Bottom right" },
        { value: "bottom-left", label: "Bottom left" },
        { value: "bottom-center", label: "Bottom" },
        { value: "top-right", label: "Top right" },
        { value: "top-left", label: "Top left" },
        { value: "top-center", label: "Top" },
        { value: "middle-center", label: "Middle" },
        { value: "tile", label: "Repeated all over" },
      ],
    },
    { id: "size", type: "range", label: "Width of the mark", default: 25, min: 3, max: 100, unit: "%" },
    { id: "opacity", type: "range", label: "Opacity", default: 60, min: 5, max: 100, unit: "%" },
    { id: "margin", type: "range", label: "Space from the edge", default: 3, min: 0, max: 30, unit: "%" },
  ],
});
