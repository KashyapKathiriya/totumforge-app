import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "escape-text",
  ref: "DEV-18",
  name: "Escape and unescape",
  description: "Escape text for JSON, JavaScript, SQL, shells and more",
  category: "developer",
  aliases: ["escape string", "unescape", "json string", "sql escape", "shell quote", "regex escape", "unicode escape"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "text", kind: "text", label: "Input", placeholder: "Paste text", sample: 'She said "cut here",\nthen left at 5 o\'clock.', format: "code" },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Direction",
      default: "escape",
      choices: [
        { value: "escape", label: "Escape" },
        { value: "unescape", label: "Unescape" },
      ],
    },
    {
      id: "target",
      type: "choice",
      label: "For",
      default: "json",
      choices: [
        { value: "json", label: "JSON string" },
        { value: "js", label: "JavaScript string" },
        { value: "sql", label: "SQL string" },
        { value: "shell", label: "Shell argument" },
        { value: "regex", label: "Regular expression" },
        { value: "csv", label: "CSV field" },
        { value: "unicode", label: "Unicode \\\\u codes" },
      ],
    },
  ],
});
