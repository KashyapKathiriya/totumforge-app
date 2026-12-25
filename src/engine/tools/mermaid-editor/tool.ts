import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "mermaid-editor",
  ref: "DEV-36",
  name: "Mermaid editor",
  description: "Draw diagrams from text and save them",
  category: "developer",
  aliases: ["mermaid", "flowchart", "sequence diagram", "gantt", "diagram as code"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
