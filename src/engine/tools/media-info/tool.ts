import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "media-info",
  ref: "MED-16",
  name: "Media info",
  description: "Container, tracks, codecs and bit rate",
  category: "media",
  aliases: ["mediainfo", "codec checker", "video info", "duration"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
