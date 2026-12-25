import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-speed",
  ref: "MED-10",
  name: "Change speed",
  description: "Slow down or speed up a video",
  category: "media",
  aliases: ["slow motion", "timelapse", "speed up video"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
