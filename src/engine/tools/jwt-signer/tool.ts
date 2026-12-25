import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "jwt-signer",
  ref: "SEC-11",
  name: "JWT signer",
  description: "Make a signed token from JSON",
  category: "security",
  aliases: ["sign jwt", "create jwt", "jwt generator", "hs256"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "payload",
      kind: "text",
      label: "Claims",
      placeholder: "A JSON object",
      sample: '{"sub":"1234567890","name":"Asha","role":"editor"}',
      format: "code",
    },
    {
      id: "key",
      kind: "text",
      label: "Secret or private key",
      placeholder: "A secret, or a PKCS #8 PEM key",
      sample: "sample-secret-at-least-32-bytes-long",
      format: "code",
    },
  ],
  options: [
    {
      id: "alg",
      type: "choice",
      label: "Algorithm",
      default: "HS256",
      choices: [
        { value: "HS256", label: "HS256" },
        { value: "HS384", label: "HS384" },
        { value: "HS512", label: "HS512" },
        { value: "RS256", label: "RS256" },
        { value: "ES256", label: "ES256" },
        { value: "EdDSA", label: "EdDSA" },
      ],
    },
    {
      id: "expires",
      type: "choice",
      label: "Expires",
      default: "none",
      choices: [
        { value: "none", label: "Never" },
        { value: "900", label: "In 15 minutes" },
        { value: "3600", label: "In an hour" },
        { value: "86400", label: "In a day" },
        { value: "2592000", label: "In 30 days" },
      ],
    },
    { id: "issued", type: "switch", label: "Add the time of issue", default: true },
  ],
  sensitive: true,
});
