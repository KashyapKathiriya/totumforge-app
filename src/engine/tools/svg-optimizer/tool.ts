import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "svg-optimizer",
  ref: "IMG-10",
  name: "SVG optimizer",
  description: "Make SVG drawings smaller and cleaner",
  category: "images",
  aliases: ["svgo", "minify svg", "compress svg", "clean svg", "svg cleaner"],
  layout: "files",
  network: "none",
  limits: "Files up to 10 MB",
  inputs: [{ id: "files", kind: "files", label: "SVG files", hint: "SVG drawings", accept: ["image/svg+xml", "text/plain"], run: "each" }],
  options: [
    {
      id: "level",
      type: "choice",
      label: "How much",
      default: "standard",
      choices: [
        { value: "light", label: "Light" },
        { value: "standard", label: "Standard" },
        { value: "strong", label: "Strong" },
      ],
      hint: "Strong rounds numbers and drops the fixed size, so compare the result",
    },
    {
      id: "ids",
      type: "switch",
      label: "Keep ids",
      default: false,
      hint: "When CSS or code points at them",
      when: { option: "level", is: ["standard", "strong"] },
    },
    { id: "scripts", type: "switch", label: "Remove scripts", default: false },
    { id: "pretty", type: "switch", label: "Easy to read", default: false, advanced: true },
  ],
});
