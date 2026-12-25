import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "tone-generator",
  ref: "MED-22",
  name: "Tone and noise generator",
  description: "Sine tones, sweeps, white and pink noise",
  category: "media",
  aliases: ["frequency generator", "sine wave", "pink noise", "speaker test"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
