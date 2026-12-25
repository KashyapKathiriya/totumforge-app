import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-bookmarks",
  ref: "PDF-23",
  name: "Bookmark editor",
  description: "Add, rename and nest the bookmarks of a PDF",
  category: "pdf",
  aliases: ["pdf bookmarks", "outline editor", "table of contents", "pdf outline", "pdf toc"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [
    { id: "action", type: "text", label: "Step", default: "write" },
    { id: "bookmarks", type: "text", label: "Bookmarks", default: "" },
    { id: "password", type: "text", label: "Password", default: "", secret: true },
  ],
});
