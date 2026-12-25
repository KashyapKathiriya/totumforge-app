import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pitch-shifter",
  ref: "MED-24",
  name: "Pitch shifter",
  description: "Raise or lower pitch and keep the length",
  category: "media",
  aliases: ["transpose", "key change", "semitones"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
