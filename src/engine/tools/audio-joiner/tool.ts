import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "audio-joiner",
  ref: "MED-13",
  name: "Join audio",
  description: "Join sound files with a gap or crossfade",
  category: "media",
  aliases: ["merge audio", "combine mp3", "crossfade"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
