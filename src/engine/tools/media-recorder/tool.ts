import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "media-recorder",
  ref: "MED-19",
  name: "Camera and voice recorder",
  description: "Record from a camera or microphone",
  category: "media",
  aliases: ["webcam", "voice memo", "record audio", "dictaphone"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
