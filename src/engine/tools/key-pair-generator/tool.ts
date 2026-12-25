import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "key-pair-generator",
  ref: "SEC-09",
  name: "Key pair generator",
  description: "Make a private and public key in PEM or JWK",
  category: "security",
  aliases: ["rsa key", "ecdsa", "ed25519", "public key", "private key", "pem", "jwk"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Kind",
      default: "ed25519",
      choices: [
        { value: "ed25519", label: "Ed25519" },
        { value: "ec256", label: "ECDSA P-256" },
        { value: "ec384", label: "ECDSA P-384" },
        { value: "rsa2048", label: "RSA 2048" },
        { value: "rsa4096", label: "RSA 4096" },
      ],
    },
    {
      id: "format",
      type: "choice",
      label: "Write as",
      default: "pem",
      choices: [
        { value: "pem", label: "PEM" },
        { value: "jwk", label: "JWK" },
      ],
    },
  ],
  sensitive: true,
  timeout: 60_000,
});
