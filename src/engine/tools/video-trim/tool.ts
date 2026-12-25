import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-trim",
  ref: "MED-02",
  name: "Trim video",
  description: "Cut a video to the part you want",
  category: "media",
  aliases: ["cut video", "video cutter", "clip"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
