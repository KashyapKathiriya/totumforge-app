import type { OptionValues, Sample } from "../../core/contract";

const gives = (text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${options.action ?? "wrap"}: ${JSON.stringify(text)}`,
  inputs: { text },
  options,
  expect,
});

const samples: Sample[] = [
  gives("aaa bbb ccc ddd", "aaa bbb ccc\nddd", { width: 11 }),
  gives("  aaaa bbbb cccc", "  aaaa bbbb\n  cccc", { width: 11 }),
  gives("abcdefghijklmnop q", "abcdefghijklmnop\nq", { width: 10 }),
  gives("a\nb\n\nc", "a b\n\nc", { action: "unwrap" }),
  gives("a\n\nb", "  a\n\n  b", { action: "indent" }),
  gives("    a\n      b", "a\n  b", { action: "outdent" }),
  gives("\ta", "    a", { action: "spaces", size: 4 }),
  gives("     a", "\t\t a", { action: "tabs", size: 2 }),
  gives("", ""),
];
export default samples;
