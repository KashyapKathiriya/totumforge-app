import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "epub-reader",
  ref: "PDF-28",
  name: "Ebook reader",
  description: "Read EPUB, Kindle, FB2 and comic books, with bookmarks and highlights",
  category: "pdf",
  aliases: ["epub", "epub viewer", "mobi reader", "azw3 reader", "kindle reader", "fb2", "cbz", "cbr", "comic reader", "epub to text", "epub to markdown", "epub metadata"],
  layout: "view",
  network: "none",
  limits: "Books without copy protection, up to 20 million characters. Comics up to 150 MB unpacked",
  inputs: [],
  options: [],
});
