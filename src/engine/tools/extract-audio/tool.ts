import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "extract-audio",
  ref: "MED-06",
  name: "Extract audio",
  description: "Save the sound of a video as its own file",
  category: "media",
  aliases: ["video to audio", "rip audio", "video to wav"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
