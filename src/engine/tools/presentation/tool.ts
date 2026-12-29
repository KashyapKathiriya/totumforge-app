import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "presentation",
  ref: "SLD-01",
  name: "Presentation maker",
  description: "Make slides, present them full screen, and save them as PowerPoint or PDF",
  category: "pdf",
  aliases: ["slides", "google slides alternative", "powerpoint online", "ppt maker", "pptx editor", "slideshow", "deck"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
