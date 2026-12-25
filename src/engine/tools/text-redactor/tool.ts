import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-redactor",
  ref: "TXT-26",
  name: "Text redactor",
  description: "Hide emails, phones, cards and tokens",
  category: "text",
  aliases: ["redact", "anonymize", "remove personal data", "mask", "scrub logs"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Text",
      placeholder: "Paste a message or log",
      sample: "Reach Sam at sam@example.com or +1 (555) 010-4477.\nCard 4111 1111 1111 1111, server 192.168.1.20, token=9f8e7d6c5b4a",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "text",
      choices: [
        { value: "text", label: "Redacted text" },
        { value: "list", label: "What was found" },
      ],
    },
    { id: "email", type: "switch", label: "Emails", default: true },
    { id: "phone", type: "switch", label: "Phone numbers", default: true },
    { id: "card", type: "switch", label: "Card numbers", default: true },
    { id: "iban", type: "switch", label: "Bank accounts", default: true },
    { id: "secret", type: "switch", label: "Keys and tokens", default: true },
    { id: "ip", type: "switch", label: "IP addresses", default: true },
    {
      id: "keep",
      type: "text",
      label: "Leave these",
      default: "",
      placeholder: "Values to keep, by commas",
      hint: "Review the finds, then list any that should stay",
    },
    { id: "words", type: "text", label: "Also hide", default: "", placeholder: "Names or words, by commas" },
    {
      id: "style",
      type: "choice",
      label: "Replace with",
      default: "label",
      choices: [
        { value: "label", label: "Label" },
        { value: "blocks", label: "Blocks" },
        { value: "removed", label: "[removed]" },
      ],
    },
  ],
});
