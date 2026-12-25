import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "hmac-generator",
  ref: "SEC-06",
  name: "HMAC generator",
  description: "Sign a message with a secret key",
  category: "security",
  aliases: ["hmac sha256", "message signature", "webhook signature", "sign message"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "message",
      kind: "text",
      label: "Message",
      placeholder: "The text to sign",
      sample: '{"event":"order.paid","id":"TF-7"}',
      format: "code",
      keepFile: true,
    },
    { id: "key", kind: "text", label: "Key", placeholder: "The secret", sample: "sample-signing-key", field: "text" },
  ],
  options: [
    {
      id: "hash",
      type: "choice",
      label: "Hash",
      default: "SHA-256",
      choices: [
        { value: "SHA-256", label: "SHA-256" },
        { value: "SHA-384", label: "SHA-384" },
        { value: "SHA-512", label: "SHA-512" },
        { value: "SHA-1", label: "SHA-1" },
      ],
    },
    {
      id: "keyAs",
      type: "choice",
      label: "Key is",
      default: "text",
      choices: [
        { value: "text", label: "Text" },
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
      ],
    },
    {
      id: "output",
      type: "choice",
      label: "Write as",
      default: "hex",
      choices: [
        { value: "hex", label: "Hex" },
        { value: "base64", label: "Base64" },
      ],
    },
  ],
  sensitive: true,
});
