import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "passphrase",
  ref: "SEC-03",
  name: "Passphrase generator",
  description: "Make a password out of random words",
  category: "security",
  aliases: ["passphrase", "word password", "diceware", "memorable password"],
  layout: "generator",
  network: "none",
  sensitive: true,
  inputs: [],
  options: [
    { id: "words", type: "range", label: "Words", default: 6, min: 3, max: 20 },
    { id: "count", type: "range", label: "How many", default: 4, min: 1, max: 100, typed: true },
    { id: "separator", type: "text", label: "Separator", default: "-", mono: true },
    { id: "capital", type: "switch", label: "Capital letters", default: false },
    { id: "number", type: "switch", label: "Add a number", default: false },
  ],
  commands: [{ name: "passphrase", options: { count: 1 }, argument: "words" }],
});
