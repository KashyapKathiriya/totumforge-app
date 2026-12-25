import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-frames",
  ref: "MED-08",
  name: "Extract frames",
  description: "Save video frames or a contact sheet",
  category: "media",
  aliases: ["video to images", "screenshot video", "thumbnail", "contact sheet"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
