import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-audio",
  ref: "MED-05",
  name: "Mute or replace audio",
  description: "Remove, replace or mix the sound of a video",
  category: "media",
  aliases: ["mute video", "add music", "dub"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
