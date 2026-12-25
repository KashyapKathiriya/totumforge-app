import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "subtitle-burner",
  ref: "MED-21",
  name: "Burn in subtitles",
  description: "Draw SRT or VTT subtitles into a video",
  category: "media",
  aliases: ["hardcode subtitles", "captions", "add subtitles"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
