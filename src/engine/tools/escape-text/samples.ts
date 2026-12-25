import type { Sample } from "../../core/contract";

const both = (target: string, plain: string, escaped: string): Sample[] => [
  { name: `${target}: escape`, inputs: { text: plain }, options: { target, mode: "escape" }, expect: escaped },
  { name: `${target}: unescape`, inputs: { text: escaped }, options: { target, mode: "unescape" }, expect: plain },
];

const samples: Sample[] = [
  ...both("json", 'a"b\\c\n\t', 'a\\"b\\\\c\\n\\t'),
  ...both("js", "it's `${x}`", "it\\'s \\`\\${x}\\`"),
  ...both("sql", "O'Neil", "'O''Neil'"),
  ...both("shell", "it's $HOME", "'it'\\''s $HOME'"),
  ...both("regex", "a.b(1)", "a\\.b\\(1\\)"),
  ...both("csv", 'say "hi", twice', '"say ""hi"", twice"'),
  ...both("unicode", "é→🌳", "\\u00e9\\u2192\\ud83c\\udf33"),
  { name: "js codes", inputs: { text: "\\x41\\u{1F333}" }, options: { target: "js", mode: "unescape" }, expect: "A🌳" },
  { name: "empty", inputs: { text: "" }, options: { target: "sql" }, expect: "" },
];
export default samples;
