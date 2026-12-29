import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "flowchart",
  ref: "DIA-02",
  name: "Flowchart maker",
  description: "Draw flowcharts by dragging shapes or typing Mermaid, and open draw.io files",
  category: "diagram",
  aliases: ["flow chart", "diagram maker", "draw.io alternative", "drawio", "lucidchart alternative", "process map", "mermaid flowchart", "drawio viewer"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
