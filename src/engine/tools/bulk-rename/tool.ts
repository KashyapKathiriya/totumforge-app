import { ANY_FILE } from "../../core/any-file";
import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "bulk-rename",
  ref: "FIL-04",
  name: "Bulk rename",
  description: "Rename many files by pattern and number",
  category: "files",
  aliases: ["rename files", "batch rename", "number files", "renamer"],
  layout: "files",
  network: "none",
  limits: "Up to 2,000 files and 500 MB together",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "Files", hint: "Files of any kind, in order", accept: ANY_FILE, run: "together" }],
  options: [
    { id: "pattern", type: "text", label: "New name", default: "{name}", mono: true, hint: "{name} {n} {date} {taken} {ext}" },
    { id: "find", type: "text", label: "Find", default: "", mono: true },
    { id: "replace", type: "text", label: "Replace with", default: "", mono: true },
    { id: "regex", type: "switch", label: "Regular expression", default: false },
    { id: "matchCase", type: "switch", label: "Match case", default: false, advanced: true },
    {
      id: "case",
      type: "choice",
      label: "Letters",
      default: "keep",
      choices: [
        { value: "keep", label: "As they are" },
        { value: "lower", label: "lower case" },
        { value: "upper", label: "UPPER CASE" },
        { value: "title", label: "Title Case" },
        { value: "kebab", label: "kebab-case" },
        { value: "snake", label: "snake_case" },
      ],
    },
    { id: "start", type: "range", label: "Number from", default: 1, min: 0, max: 1_000_000, typed: true },
    { id: "step", type: "range", label: "Step", default: 1, min: 1, max: 1000, typed: true, advanced: true },
    { id: "digits", type: "range", label: "Digits", default: 2, min: 1, max: 8 },
    { id: "date", type: "text", label: "Date", default: "", placeholder: "Today", advanced: true },
    { id: "list", type: "switch", label: "Add a list for undoing", default: true },
  ],
});
