import { defineTool, type Condition } from "../../core/contract";

const scripts: Condition = { option: "language", is: ["javascript", "typescript"] };

export default defineTool({
  slug: "code-formatter",
  ref: "DEV-13",
  name: "Code formatter",
  description: "Tidy HTML, CSS, JS, TS, Markdown and YAML",
  category: "developer",
  aliases: ["prettier", "beautify", "format html", "format css", "format javascript", "graphql", "yaml formatter"],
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
      sample: 'const total=(items)=>items.filter(i=>i.qty>0).reduce((sum,{price,qty})=>sum+price*qty,0)\nexport default {name:"basket",total}',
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
        { value: "typescript", label: "TypeScript" },
        { value: "html", label: "HTML" },
        { value: "css", label: "CSS" },
        { value: "scss", label: "SCSS" },
        { value: "less", label: "Less" },
        { value: "json", label: "JSON" },
        { value: "graphql", label: "GraphQL" },
        { value: "markdown", label: "Markdown" },
        { value: "yaml", label: "YAML" },
      ],
    },
    {
      id: "indent",
      type: "choice",
      label: "Indent",
      default: "2",
      choices: [
        { value: "2", label: "2" },
        { value: "4", label: "4" },
        { value: "tab", label: "Tab" },
      ],
    },
    { id: "width", type: "range", label: "Line width", default: 80, min: 20, max: 200, typed: true },
    { id: "semi", type: "switch", label: "Semicolons", default: true, when: scripts },
    {
      id: "single",
      type: "switch",
      label: "Single quotes",
      default: false,
      when: { option: "language", is: ["javascript", "typescript", "css", "scss", "less", "html", "yaml"] },
    },
    {
      id: "commas",
      type: "choice",
      label: "Trailing commas",
      default: "all",
      advanced: true,
      when: scripts,
      choices: [
        { value: "all", label: "All" },
        { value: "es5", label: "ES5" },
        { value: "none", label: "None" },
      ],
    },
    { id: "spacing", type: "switch", label: "Spaces inside braces", default: true, advanced: true },
    {
      id: "prose",
      type: "choice",
      label: "Wrap text",
      default: "preserve",
      advanced: true,
      when: { option: "language", is: ["markdown", "yaml"] },
      choices: [
        { value: "preserve", label: "As written" },
        { value: "always", label: "At the line width" },
        { value: "never", label: "Never" },
      ],
    },
  ],
});
