import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "photo-editor",
  ref: "IMG-12",
  name: "Photo editor",
  description: "Edit with layers, crop, text and background removal, sized for social posts",
  category: "images",
  aliases: ["image editor", "draw on picture", "layers", "annotate image", "paint"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
