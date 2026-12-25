import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "key-converter",
  ref: "SEC-16",
  name: "Key format converter",
  description: "Convert keys between PEM, DER, JWK and SSH",
  category: "security",
  aliases: ["pem to jwk", "jwk to pem", "ssh public key", "pkcs8", "pkcs1", "openssl"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [
    {
      id: "key",
      kind: "text",
      label: "Key",
      placeholder: "PEM, JWK, SSH public key, or a DER file",
      // A public key made for this example.
      sample:
        "-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEW6oDX0pD1No5sGoQnWmnn5/8XwCe\n/p+wz3nM6DEmSAoIFd2RdUl4JiqRZ8WD1b9BsZayUCrr4HcKx4G3MbDWWA==\n-----END PUBLIC KEY-----",
      format: "code",
      acceptsFile: true,
      keepFile: true,
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Convert to",
      default: "jwk",
      choices: [
        { value: "jwk", label: "JWK" },
        { value: "pem", label: "PEM (PKCS#8 or SPKI)" },
        { value: "legacy", label: "PEM (PKCS#1 or SEC1)" },
        { value: "ssh", label: "SSH public key" },
        { value: "base64", label: "DER as Base64" },
        { value: "der", label: "DER file" },
      ],
    },
    {
      id: "publicOnly",
      type: "switch",
      label: "Public half only",
      default: false,
      when: { option: "to", is: ["jwk", "pem", "legacy", "base64", "der"] },
    },
    { id: "comment", type: "text", label: "Comment", default: "", when: { option: "to", is: ["ssh"] } },
  ],
});
