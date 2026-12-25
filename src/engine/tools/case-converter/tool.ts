import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "case-converter",
  ref: "TXT-03",
  name: "Case converter",
  description: "Change text to title case, camelCase, snake_case and more",
  category: "text",
  aliases: ["uppercase", "lowercase", "title case", "capitalize", "camel case", "snake case", "kebab case"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste or type text",
      sample: "the quick guide to sharpening tools\nhow to read a userID from JSONData",
    },
  ],
  options: [
    {
      id: "case",
      type: "choice",
      label: "Change to",
      default: "title",
      choices: [
        { value: "upper", label: "UPPER CASE" },
        { value: "lower", label: "lower case" },
        { value: "title", label: "Title Case" },
        { value: "sentence", label: "Sentence case" },
        { value: "capital", label: "Every Word Capital" },
        { value: "toggle", label: "tOGGLE cASE" },
        { value: "camel", label: "camelCase" },
        { value: "pascal", label: "PascalCase" },
        { value: "snake", label: "snake_case" },
        { value: "constant", label: "CONSTANT_CASE" },
        { value: "kebab", label: "kebab-case" },
        { value: "train", label: "Train-Case" },
        { value: "dot", label: "dot.case" },
        { value: "path", label: "path/case" },
      ],
    },
  ],
  commands: [
    { name: "upper", options: { case: "upper" } },
    { name: "lower", options: { case: "lower" } },
    { name: "title", options: { case: "title" } },
    { name: "camel", options: { case: "camel" } },
    { name: "snake", options: { case: "snake" } },
    { name: "kebab", options: { case: "kebab" } },
  ],
});
