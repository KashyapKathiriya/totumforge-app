import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "audio-normalizer",
  ref: "MED-14",
  name: "Normalize audio",
  description: "Bring files to the same loudness or peak",
  category: "media",
  aliases: ["loudness", "lufs", "volume level", "peak"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
