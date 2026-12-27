import type { Output, Sample } from "../../core/contract";

const marks =
  (...wanted: [number, number][]) =>
  (output: Output) => {
    const found = output.kind === "text" ? output.marks?.map(({ start, end }) => [start, end]) : null;
    if (JSON.stringify(found) !== JSON.stringify(wanted)) throw new Error(`Unexpected matches: ${JSON.stringify(found)}`);
  };
const includes =
  (...parts: string[]) =>
  (output: Output) => {
    const missing = output.kind === "text" ? parts.find((part) => !output.value.includes(part)) : "text";
    if (missing) throw new Error(`Missing “${missing}” in ${JSON.stringify(output)}`);
  };

const samples: Sample[] = [
  { name: "reads Unicode classes without being told", inputs: { text: "né 1", pattern: "\\p{L}+" }, expect: marks([0, 2]) },
  { name: "marks every match", inputs: { text: "a1 b22", pattern: "\\d+" }, expect: marks([1, 2], [4, 6]) },
  { name: "marks only the first", inputs: { text: "a1 b22", pattern: "\\d+" }, options: { global: false }, expect: marks([1, 2]) },
  { name: "reads slashes and flags", inputs: { text: "Tool tool", pattern: "/TOOL/gi" }, expect: marks([0, 4], [5, 9]) },
  { name: "copes with empty matches", inputs: { text: "abc", pattern: "x*" }, expect: marks() },
  {
    name: "lists groups by name and number",
    inputs: { text: "2026-12", pattern: "(?<year>\\d+)-(\\d+)" },
    options: { show: "groups" },
    expect: "1. 2026-12  at 0\n   year: 2026\n   2: 12",
  },
  { name: "replaces", inputs: { text: "a-b", pattern: "(\\w)-(\\w)" }, options: { show: "replace", replacement: "$2+$1" }, expect: "b+a" },
  {
    name: "explains a pattern",
    inputs: { text: "x", pattern: "^(?<year>\\d{4})-abc?[a-z]+?|\\bfoo" },
    options: { show: "explain" },
    expect: includes(
      "the start",
      "group “year”",
      "a digit, exactly 4 times",
      "“-ab”",
      "“c”, once or not at all",
      "one of a-z, once or more, as few",
      "or\n",
      "“foo”",
    ),
  },
  { name: "waits for a pattern", inputs: { text: "abc", pattern: "" }, expect: "abc" },
  { name: "names a broken pattern", inputs: { text: "abc", pattern: "(" }, error: "invalid_input" },
  {
    name: "handles a long text",
    inputs: { text: "ab ".repeat(100_000), pattern: "b" },
    expect: (output) => {
      if (output.kind !== "text" || output.marks?.length !== 100_000) throw new Error("Expected 100,000 matches");
    },
  },
  {
    name: "explains emoji and dots",
    inputs: { text: "x", pattern: "/😀+a./u" },
    options: { show: "explain" },
    expect: includes("“😀”, once or more", "any character but a line break"),
  },
  {
    name: "names groups in any language",
    inputs: { text: "1b", pattern: "(?<año>\\d)(?<=1)(b)" },
    options: { show: "groups" },
    expect: "1. 1b  at 0\n   año: 1\n   2: b",
  },
];
export default samples;
