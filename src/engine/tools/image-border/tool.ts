import { defineTool } from "../../core/contract";

const share = (id: string, label: string, value: number, max: number) =>
  ({ id, type: "range", label, default: value, min: 0, max, unit: "%" }) as const;

export default defineTool({
  slug: "image-border",
  ref: "IMG-21",
  name: "Add border and padding",
  description: "Frame pictures with space, corners and shadow",
  category: "images",
  aliases: ["add frame", "add padding", "rounded corners", "drop shadow", "screenshot background", "white border"],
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
    share("padding", "Space around", 8, 50),
    {
      id: "fill",
      type: "choice",
      label: "Fill the space with",
      default: "color",
      choices: [
        { value: "color", label: "Color" },
        { value: "blur", label: "Blurred picture" },
        { value: "none", label: "Nothing" },
      ],
    },
    { id: "background", type: "color", label: "Space color", default: "#e9ddcc", when: { option: "fill", is: ["color"] } },
    share("border", "Border", 0, 20),
    { id: "color", type: "color", label: "Border color", default: "#ffffff" },
    share("radius", "Rounded corners", 3, 50),
    { id: "shadow", type: "switch", label: "Shadow", default: true },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "same",
      choices: [
        { value: "same", label: "Same" },
        { value: "png", label: "PNG" },
        { value: "jpeg", label: "JPEG" },
        { value: "webp", label: "WebP" },
      ],
    },
  ],
});
