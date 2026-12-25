import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "code-minifier",
  ref: "DEV-14",
  name: "Code minifier",
  description: "Shrink HTML, CSS and JavaScript",
  category: "developer",
  aliases: ["minify", "minify js", "minify css", "minify html", "compress code", "uglify", "terser"],
  layout: "transform",
  network: "none",
  timeout: 20_000,
  inputs: [
    {
      id: "code",
      kind: "text",
      label: "Code",
      format: "code",
      placeholder: "Paste code, then pick its language",
      sample:
        "// Adds up a basket\nfunction basketTotal(items) {\n  let total = 0;\n  for (const item of items) {\n    total += item.price * item.quantity;\n  }\n  return total;\n}\n\nconsole.log(basketTotal([{ price: 4.5, quantity: 2 }]));",
    },
  ],
  options: [
    {
      id: "language",
      type: "choice",
      label: "Language",
      default: "javascript",
      choices: [
        { value: "javascript", label: "JavaScript" },
        { value: "css", label: "CSS" },
        { value: "html", label: "HTML" },
      ],
    },
    { id: "mangle", type: "switch", label: "Shorten names", default: true, when: { option: "language", is: ["javascript", "html"] } },
    { id: "merge", type: "switch", label: "Merge rules", default: true, when: { option: "language", is: ["css"] } },
    { id: "licenses", type: "switch", label: "Keep license comments", default: true, hint: "Comments marked /*! or @license" },
  ],
});
