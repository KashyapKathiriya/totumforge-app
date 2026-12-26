import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "encrypt-file",
  ref: "SEC-08",
  name: "Encrypt text or file",
  description: "Lock text or a file with a passphrase",
  category: "security",
  aliases: ["encrypt file", "decrypt file", "aes", "aes-256-gcm", "lock file"],
  layout: "transform",
  network: "none",
  limits: "Files up to 200 MB",
  inputs: [
    {
      id: "data",
      kind: "text",
      label: "Text or file",
      placeholder: "Type text, or open any file",
      sample: "The spare key is under the third bench.",
      acceptsFile: true,
      keepFile: true,
    },
    {
      id: "passphrase",
      kind: "text",
      label: "Passphrase",
      placeholder: "Cannot be recovered if lost",
      sample: "correct horse battery staple",
      field: "text",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Direction",
      default: "encrypt",
      choices: [
        { value: "encrypt", label: "Encrypt" },
        { value: "decrypt", label: "Decrypt" },
      ],
    },
    {
      id: "write",
      type: "choice",
      label: "Save as",
      default: "file",
      when: { option: "mode", is: ["encrypt"] },
      choices: [
        { value: "file", label: "File" },
        { value: "text", label: "Base64 text" },
      ],
    },
  ],
  sensitive: true,
  manual: true,
});
