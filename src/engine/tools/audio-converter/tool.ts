import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "audio-converter",
  ref: "MED-11",
  name: "Audio converter",
  description: "Convert sound files to WAV or Opus",
  category: "media",
  aliases: ["wav", "ogg", "m4a", "mp3 to wav", "flac to wav"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
