import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "json-diff",
  ref: "DEV-09",
  name: "JSON diff",
  description: "Compare two JSON documents by structure",
  category: "developer",
  aliases: ["compare json", "json patch", "json compare", "rfc 6902"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "before",
      kind: "text",
      label: "Original",
      placeholder: "Paste the first JSON",
      sample: '{"name":"bench","size":{"w":120,"h":90},"tags":["oak","flat"]}',
      format: "code",
    },
    {
      id: "after",
      kind: "text",
      label: "Changed",
      placeholder: "Paste the second JSON",
      sample: '{"size":{"h":90,"w":140},"name":"bench","tags":["oak","flat","sealed"],"done":true}',
      format: "code",
    },
  ],
  options: [],
});
