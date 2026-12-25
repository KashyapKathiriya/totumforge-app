import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "silence-remover",
  ref: "MED-25",
  name: "Silence remover",
  description: "Cut the quiet pauses out of a recording",
  category: "media",
  aliases: ["remove silence", "trim pauses", "podcast"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
