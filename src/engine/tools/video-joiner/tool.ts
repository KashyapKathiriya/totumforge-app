import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "video-joiner",
  ref: "MED-09",
  name: "Join videos",
  description: "Put clips one after another in one video",
  category: "media",
  aliases: ["merge video", "combine video", "concatenate"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
