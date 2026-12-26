import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "epub-reader",
  ref: "PDF-28",
  name: "EPUB viewer and converter",
  description: "Read an e-book and save it as text",
  category: "pdf",
  aliases: ["epub", "ebook reader", "epub to text", "epub to markdown", "epub metadata"],
  layout: "view",
  network: "none",
  limits: "Books up to 20 million characters",
  inputs: [],
  options: [],
});
