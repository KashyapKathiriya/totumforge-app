import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-to-gif",
  ref: "MED-07",
  name: "Video to GIF",
  description: "Turn part of a video into an animated GIF",
  category: "media",
  aliases: ["gif maker", "mp4 to gif", "webm to gif"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
