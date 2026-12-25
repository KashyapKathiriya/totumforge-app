import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "jwt-decoder",
  ref: "DEV-07",
  name: "JWT decoder",
  description: "Read what is inside a token, when it expires, and check its signature",
  category: "developer",
  aliases: ["json web token", "bearer token", "claims", "jwt verify", "access token"],
  layout: "transform",
  network: "none",
  // Tokens open accounts, so they are treated like passwords.
  sensitive: true,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Token",
      placeholder: "Paste a token that starts with eyJ",
      sample:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "key",
      type: "text",
      label: "Key to check with",
      default: "",
      secret: true,
      placeholder: "Secret, PEM or JWK",
      hint: "The shared secret for HS tokens, or the public key for the others. It stays on this device.",
    },
    { id: "base64", type: "switch", label: "The secret is Base64", default: false, advanced: true },
  ],
});
