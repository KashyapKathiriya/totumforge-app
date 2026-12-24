import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "password-generator",
  ref: "SEC-01",
  name: "Password generator",
  description: "Make strong random passwords on this device",
  category: "security",
  aliases: ["password", "random string", "secret", "passcode", "pw"],
  layout: "generator",
  network: "none",
  sensitive: true,
  inputs: [],
  options: [
    { id: "length", type: "range", label: "Length", default: 20, min: 4, max: 128 },
    { id: "count", type: "range", label: "How many", default: 4, min: 1, max: 100 },
    { id: "lower", type: "switch", label: "Lowercase", default: true },
    { id: "upper", type: "switch", label: "Uppercase", default: true },
    { id: "digits", type: "switch", label: "Numbers", default: true },
    { id: "symbols", type: "switch", label: "Symbols", default: true },
    {
      id: "clear",
      type: "switch",
      label: "Skip look-alikes",
      default: true,
      advanced: true,
      hint: "Leaves out l, I, 1, O and 0",
    },
    {
      id: "custom",
      type: "text",
      label: "Symbols to use",
      default: "!@#$%^&*-_=+?",
      mono: true,
      advanced: true,
      when: { option: "symbols", is: [true] },
    },
  ],
  commands: [
    { name: "password", options: { count: 1 }, argument: "length" },
    { name: "pw", options: { count: 1 }, argument: "length" },
  ],
});
