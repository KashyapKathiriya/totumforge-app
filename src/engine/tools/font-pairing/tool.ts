import { defineTool } from "../../core/contract";
import { PAIRS, STACKS } from "./fonts";

const stacks = Object.entries(STACKS).map(([value, { label }]) => ({ value, label }));
const own = { option: "pair", is: ["custom"] };

export default defineTool({
  slug: "font-pairing",
  ref: "DSN-20",
  name: "Font pairing",
  description: "Pair heading and body fonts and copy the CSS",
  category: "design",
  aliases: ["font stack", "system fonts", "typography pairing", "font combinations"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "pair",
      type: "choice",
      label: "Pairing",
      default: "editorial",
      choices: [...Object.entries(PAIRS).map(([value, { label }]) => ({ value, label })), { value: "custom", label: "My own" }],
    },
    { id: "heading", type: "choice", label: "Headings", default: "geometric", choices: stacks, when: own },
    { id: "body", type: "choice", label: "Body", default: "system", choices: stacks, when: own },
    { id: "headingName", type: "text", label: "Installed heading font", default: "", placeholder: "Fraunces", advanced: true },
    { id: "bodyName", type: "text", label: "Installed body font", default: "", placeholder: "Atkinson Hyperlegible", advanced: true },
    {
      id: "output",
      type: "choice",
      label: "Show as",
      default: "css",
      choices: [
        { value: "css", label: "CSS" },
        { value: "svg", label: "Preview picture" },
      ],
    },
    { id: "title", type: "text", label: "Preview heading", default: "Measure twice, cut once", when: { option: "output", is: ["svg"] } },
  ],
});
