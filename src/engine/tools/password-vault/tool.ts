import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "password-vault",
  ref: "SEC-30",
  name: "Password vault",
  description: "Keep passwords and two-step codes encrypted in this browser",
  category: "security",
  aliases: ["password manager", "2fa", "authenticator", "totp app", "bitwarden", "keepass"],
  layout: "view",
  network: "none",
  sensitive: true,
  inputs: [],
  options: [],
});
