import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "random-secret",
  ref: "SEC-15",
  name: "Random secret",
  description: "Make keys and tokens for your config files",
  category: "security",
  aliases: ["secret key", "api secret", "random bytes", "env secret", "token generator"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "bytes", type: "range", label: "Bytes", default: 32, min: 8, max: 512, typed: true },
    {
      id: "format",
      type: "choice",
      label: "Write as",
      default: "hex",
      choices: [
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
        { value: "base64url", label: "URL-safe" },
        { value: "env", label: ".env line" },
      ],
    },
    { id: "count", type: "range", label: "How many", default: 1, min: 1, max: 100, typed: true },
    { id: "name", type: "text", label: "Name", default: "SECRET_KEY", mono: true, when: { option: "format", is: ["env"] } },
  ],
  sensitive: true,
});
