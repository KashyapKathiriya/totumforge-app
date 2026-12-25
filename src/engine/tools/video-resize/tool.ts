import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-resize",
  ref: "MED-04",
  name: "Crop, rotate and resize video",
  description: "Reframe a video for any shape or social size",
  category: "media",
  aliases: ["crop video", "rotate video", "resize video", "flip video"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
