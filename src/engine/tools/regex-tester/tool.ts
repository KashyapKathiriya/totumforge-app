import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "regex-tester",
  ref: "DEV-05",
  name: "Regex tester",
  description: "Try a pattern on real text, with groups, replacing and an explanation",
  category: "developer",
  aliases: ["regular expression", "regexp", "pattern", "match", "find and replace"],
  layout: "transform",
  network: "none",
  // Some patterns never finish. This ends them.
  timeout: 2000,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Text",
      placeholder: "Paste the text to search",
      sample: "2026-12-24 order #4821 shipped\n2026-12-25 closed\n2027-01-02 order #4822 packed",
    },
    {
      id: "pattern",
      kind: "text",
      label: "Pattern",
      placeholder: "\\d+ or /\\d+/gi",
      sample: "(?<year>\\d{4})-(\\d{2})-(\\d{2})",
      format: "code",
      field: "text",
    },
  ],
  options: [
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "matches",
      choices: [
        { value: "matches", label: "Matches in the text" },
        { value: "groups", label: "List with groups" },
        { value: "replace", label: "Text after replacing" },
        { value: "explain", label: "What the pattern means" },
      ],
    },
    {
      id: "replacement",
      type: "text",
      label: "Replace with",
      default: "",
      placeholder: "$1 or $<name>",
      mono: true,
      when: { option: "show", is: ["replace"] },
    },
    { id: "global", type: "switch", label: "All matches", default: true, hint: "Flag g" },
    { id: "ignoreCase", type: "switch", label: "Ignore case", default: false, hint: "Flag i" },
    { id: "multiline", type: "switch", label: "^ and $ match each line", default: false, hint: "Flag m", advanced: true },
    { id: "dotAll", type: "switch", label: "Dot matches line breaks", default: false, hint: "Flag s", advanced: true },
    { id: "unicode", type: "switch", label: "Full Unicode", default: false, hint: "Flag u", advanced: true },
  ],
});
