import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "tag-editor",
  ref: "MED-17",
  name: "Tag editor",
  description: "Edit MP3 and FLAC tags and cover art",
  category: "media",
  aliases: ["id3", "mp3 tags", "metadata", "album art"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
