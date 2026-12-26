import { defineTool } from "../../core/contract";
import { IMAGE_FORMATS } from "../../core/formats";

export default defineTool({
  slug: "collage-maker",
  ref: "IMG-18",
  name: "Collage maker",
  description: "Arrange several photos in a grid",
  category: "images",
  aliases: ["photo collage", "photo grid", "combine photos", "montage"],
  layout: "files",
  network: "none",
  limits: "2 to 36 pictures, each up to 100 megapixels",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "2 to 36 pictures. Drag to change their places",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "together",
      min: 2,
    },
  ],
  options: [
    {
      id: "layout",
      type: "choice",
      label: "Layout",
      default: "grid",
      choices: [
        { value: "grid", label: "Grid" },
        { value: "feature", label: "One large" },
        { value: "row", label: "Side by side" },
        { value: "column", label: "Stacked" },
      ],
    },
    { id: "columns", type: "range", label: "Columns", default: 0, min: 0, max: 8, hint: "0 chooses", when: { option: "layout", is: ["grid"] } },
    {
      id: "ratio",
      type: "choice",
      label: "Shape",
      default: "1:1",
      choices: [
        { value: "1:1", label: "Square" },
        { value: "4:3", label: "4:3" },
        { value: "3:2", label: "3:2" },
        { value: "16:9", label: "16:9" },
        { value: "3:4", label: "3:4" },
        { value: "4:5", label: "4:5" },
        { value: "9:16", label: "9:16" },
      ],
    },
    { id: "width", type: "range", label: "Width", default: 2000, min: 200, max: 6000, unit: "px", typed: true },
    { id: "spacing", type: "range", label: "Spacing", default: 2, min: 0, max: 10, unit: "%" },
    { id: "margin", type: "range", label: "Outer edge", default: 2, min: 0, max: 15, unit: "%" },
    { id: "corners", type: "range", label: "Round corners", default: 0, min: 0, max: 20, unit: "%" },
    {
      id: "fit",
      type: "choice",
      label: "Fill each space",
      default: "cover",
      choices: [
        { value: "cover", label: "Fill and crop" },
        { value: "contain", label: "Show all of it" },
      ],
    },
    { id: "background", type: "color", label: "Background", default: "#ffffff" },
    { id: "transparent", type: "switch", label: "See-through background", default: false, advanced: true },
    { id: "format", type: "choice", label: "Save as", default: "jpeg", choices: IMAGE_FORMATS },
  ],
});
