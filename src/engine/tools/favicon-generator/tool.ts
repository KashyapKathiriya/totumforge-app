import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "favicon-generator",
  ref: "IMG-11",
  name: "Favicon and app icon set",
  description: "Make every site and phone icon from one picture",
  category: "images",
  aliases: ["favicon", "app icon", "apple touch icon", "web manifest", "png to ico", "pwa icons"],
  layout: "files",
  network: "none",
  limits: "Pictures up to 100 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Logo",
      hint: "A square PNG or WebP of 512 px or more works best",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    { id: "name", type: "text", label: "Site name", default: "My site" },
    {
      id: "fit",
      type: "choice",
      label: "When not square",
      default: "pad",
      choices: [
        { value: "pad", label: "Fit inside" },
        { value: "crop", label: "Fill and crop" },
      ],
    },
    { id: "background", type: "color", label: "Background for phones", default: "#ffffff" },
    { id: "color", type: "color", label: "Theme color", default: "#ffffff", advanced: true },
  ],
});
