import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "audio-editor",
  ref: "MED-12",
  name: "Audio editor",
  description: "Trim, split, fade and change volume",
  category: "media",
  aliases: ["cut audio", "trim mp3", "waveform", "ringtone"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
