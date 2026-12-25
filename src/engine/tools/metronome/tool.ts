import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "metronome",
  ref: "MED-23",
  name: "Metronome and BPM tap",
  description: "Keep time, tap a tempo or find a song's",
  category: "media",
  aliases: ["bpm", "tap tempo", "tempo detector", "beat"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
