import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "extractor",
  ref: "TXT-06",
  name: "Extractor",
  description: "Pull emails, links, numbers or dates out of any text",
  category: "text",
  aliases: ["extract emails", "extract urls", "extract numbers", "find links", "hashtags", "scrape"],
  layout: "transform",
  network: "none",
  timeout: 5000,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste text to search",
      sample: "Order #woodshop from asha@example.com on 2026-12-24.\nSee https://example.com/plans and write to ravi@example.org by 2027-01-05.",
    },
  ],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Find",
      default: "email",
      choices: [
        { value: "email", label: "Email addresses" },
        { value: "url", label: "Links" },
        { value: "number", label: "Numbers" },
        { value: "date", label: "Dates" },
        { value: "hashtag", label: "Hashtags" },
        { value: "custom", label: "My pattern" },
      ],
    },
    {
      id: "pattern",
      type: "text",
      label: "Pattern",
      default: "",
      mono: true,
      placeholder: "[A-Z]{3}-\\d+",
      when: { option: "kind", is: ["custom"] },
    },
    { id: "unique", type: "switch", label: "Each one once", default: true },
    { id: "sort", type: "switch", label: "Sort", default: false },
  ],
});
