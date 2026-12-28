import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "background-remover",
  ref: "IMG-39",
  name: "Background remover",
  description: "Cut the background out of a photo",
  category: "images",
  aliases: ["remove background", "remove bg", "transparent background", "cut out photo", "white background"],
  layout: "files",
  network: "assets",
  asset: { name: "Background removal model", size: "about 7 MB for people or 5 MB for objects", from: "huggingface.co" },
  limits: "Fine detail such as loose hair may be rough",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Photos",
      hint: "A photo of a person or an object",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "subject",
      type: "choice",
      label: "Photo of",
      default: "person",
      choices: [
        { value: "person", label: "A person" },
        { value: "object", label: "An object" },
      ],
    },
    {
      id: "fill",
      type: "choice",
      label: "Behind it",
      default: "clear",
      choices: [
        { value: "clear", label: "Transparent" },
        { value: "color", label: "A color" },
      ],
    },
    { id: "color", type: "color", label: "Color", default: "#ffffff", when: { option: "fill", is: ["color"] } },
  ],
});
