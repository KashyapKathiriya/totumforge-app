import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "url-parser",
  ref: "DEV-20",
  name: "URL parser",
  description: "Take a link apart and strip its tracking",
  category: "developer",
  aliases: ["parse url", "query string", "query parameters", "remove tracking", "utm", "clean link"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "url",
      kind: "text",
      label: "Link",
      placeholder: "https://example.com/path?a=1",
      sample: "https://shop.example.com:8443/tools/chisel?size=12mm&utm_source=mail&utm_campaign=winter#reviews",
      format: "wrap",
    },
  ],
  options: [{ id: "strip", type: "switch", label: "Strip tracking", default: true, hint: "Removes utm_, fbclid, gclid and the like" }],
});
