import { defineTool } from "../../core/contract";

const totp = { option: "type", is: ["totp"] };

export default defineTool({
  slug: "one-time-codes",
  ref: "SEC-12",
  name: "One-time codes",
  description: "Make TOTP and HOTP codes for testing",
  category: "security",
  aliases: ["totp", "hotp", "2fa", "otp", "authenticator", "otpauth"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "secret",
      kind: "text",
      label: "Secret, link or QR picture",
      placeholder: "Base32 secret or otpauth:// link",
      sample: "JBSWY3DPEHPK3PXP",
      format: "wrap",
      acceptsFile: true,
    },
  ],
  options: [
    {
      id: "type",
      type: "choice",
      label: "Kind",
      default: "totp",
      choices: [
        { value: "totp", label: "Time (TOTP)" },
        { value: "hotp", label: "Counter (HOTP)" },
      ],
    },
    {
      id: "digits",
      type: "choice",
      label: "Digits",
      default: "6",
      choices: [
        { value: "6", label: "6" },
        { value: "7", label: "7" },
        { value: "8", label: "8" },
      ],
    },
    { id: "period", type: "range", label: "Seconds per code", default: 30, min: 5, max: 300, typed: true, when: totp },
    { id: "counter", type: "range", label: "Counter", default: 0, min: 0, max: 1_000_000_000, typed: true, when: { option: "type", is: ["hotp"] } },
    {
      id: "algorithm",
      type: "choice",
      label: "Hash",
      default: "SHA-1",
      choices: [
        { value: "SHA-1", label: "SHA-1" },
        { value: "SHA-256", label: "SHA-256" },
        { value: "SHA-512", label: "SHA-512" },
      ],
    },
    { id: "time", type: "text", label: "At Unix time", default: "", placeholder: "Now", advanced: true, when: totp },
  ],
  sensitive: true,
});
