import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-compressor",
  ref: "MED-03",
  name: "Compress video",
  description: "Make a video file smaller",
  category: "media",
  aliases: ["video compressor", "reduce video size", "shrink"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
