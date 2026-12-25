import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "password-strength",
  ref: "SEC-04",
  name: "Password strength",
  description: "See how long a password would take to guess",
  category: "security",
  aliases: ["password checker", "how strong", "password meter", "crack time"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [{ id: "password", kind: "text", label: "Password", placeholder: "Type a password to test", sample: "Summer2024!", field: "text" }],
  options: [],
});
