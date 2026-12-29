import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "document-editor",
  ref: "TXT-28",
  name: "Document editor",
  description: "Write documents, and edit them together through a private link",
  category: "text",
  aliases: ["google docs", "word processor", "rich text editor", "collaborative writing", "docx editor"],
  layout: "view",
  network: "shared",
  inputs: [],
  options: [],
});
