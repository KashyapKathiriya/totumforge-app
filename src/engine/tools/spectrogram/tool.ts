import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "spectrogram",
  ref: "MED-15",
  name: "Spectrogram",
  description: "See the frequencies in a sound over time",
  category: "media",
  aliases: ["frequency analysis", "spectrum", "audio analyzer"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
