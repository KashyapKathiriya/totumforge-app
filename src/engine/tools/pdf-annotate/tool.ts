import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-annotate",
  ref: "PDF-15",
  name: "Annotate PDF",
  description: "Highlight, draw, write and add notes on pages",
  category: "pdf",
  aliases: ["highlight pdf", "comment on pdf", "draw on pdf", "pdf notes", "markup pdf", "edit pdf"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [
    { id: "action", type: "text", label: "Step", default: "mark" },
    { id: "marks", type: "text", label: "Marks", default: "" },
    { id: "password", type: "text", label: "Password", default: "", secret: true },
  ],
});
