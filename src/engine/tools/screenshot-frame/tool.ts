import { defineTool } from "../../core/contract";
import { IMAGE_FORMATS } from "../../core/formats";

export default defineTool({
  slug: "screenshot-frame",
  ref: "IMG-15",
  name: "Screenshot frame",
  description: "Put a screenshot on a background with a window",
  category: "images",
  aliases: ["beautify screenshot", "mockup", "browser frame", "window frame", "screenshot background"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Screenshots",
      hint: "PNG, JPEG or WebP",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [
    {
      id: "background",
      type: "choice",
      label: "Background",
      default: "ocean",
      choices: [
        { value: "ocean", label: "Ocean" },
        { value: "sunset", label: "Sunset" },
        { value: "forest", label: "Forest" },
        { value: "grape", label: "Grape" },
        { value: "slate", label: "Slate" },
        { value: "solid", label: "One color" },
        { value: "none", label: "See-through" },
      ],
    },
    { id: "color", type: "color", label: "Color", default: "#e9e4da", when: { option: "background", is: ["solid"] } },
    {
      id: "window",
      type: "choice",
      label: "Window frame",
      default: "window",
      choices: [
        { value: "window", label: "Window" },
        { value: "browser", label: "Browser" },
        { value: "none", label: "None" },
      ],
    },
    { id: "title", type: "text", label: "Title or address", default: "", when: { option: "window", is: ["window", "browser"] } },
    {
      id: "theme",
      type: "choice",
      label: "Window color",
      default: "light",
      when: { option: "window", is: ["window", "browser"] },
      choices: [
        { value: "light", label: "Light" },
        { value: "dark", label: "Dark" },
      ],
    },
    { id: "padding", type: "range", label: "Padding", default: 8, min: 0, max: 40, unit: "%" },
    {
      id: "ratio",
      type: "choice",
      label: "Shape",
      default: "auto",
      choices: [
        { value: "auto", label: "Follows the screenshot" },
        { value: "16:9", label: "16:9" },
        { value: "4:3", label: "4:3" },
        { value: "1:1", label: "Square" },
        { value: "4:5", label: "4:5" },
        { value: "9:16", label: "9:16" },
        { value: "1.91:1", label: "1.91:1" },
      ],
    },
    { id: "radius", type: "range", label: "Round corners", default: 12, min: 0, max: 60 },
    { id: "shadow", type: "switch", label: "Shadow", default: true },
    { id: "format", type: "choice", label: "Save as", default: "png", choices: IMAGE_FORMATS },
  ],
});
