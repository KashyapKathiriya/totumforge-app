import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "campaign-link",
  ref: "DEV-49",
  name: "Campaign link builder",
  description: "Add UTM tags to many links at once",
  category: "developer",
  aliases: ["utm", "utm builder", "campaign url", "tracking link", "marketing link"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "urls",
      kind: "text",
      label: "Links",
      placeholder: "One link on each line",
      sample: "https://shop.example.com/sale?utm_source=old&fbclid=abc123\nhttps://shop.example.com/chisels?size=12#reviews",
      format: "code",
    },
  ],
  options: [
    { id: "source", type: "text", label: "Source", default: "", placeholder: "newsletter" },
    { id: "medium", type: "text", label: "Medium", default: "", placeholder: "email" },
    { id: "campaign", type: "text", label: "Campaign", default: "", placeholder: "winter_sale" },
    { id: "term", type: "text", label: "Term", default: "", advanced: true, placeholder: "Paid search keyword" },
    { id: "content", type: "text", label: "Content", default: "", advanced: true, placeholder: "header_button" },
    { id: "id", type: "text", label: "Campaign ID", default: "", advanced: true },
    { id: "strip", type: "switch", label: "Strip old tracking", default: true, hint: "Removes utm_, fbclid, gclid and the like" },
    { id: "lowercase", type: "switch", label: "Lowercase tags", default: true, advanced: true },
    { id: "underscores", type: "switch", label: "Spaces to underscores", default: true, advanced: true },
  ],
});
