import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, inputs: Record<string, string>, expect: string, options: OptionValues = {}): Sample => ({
  name,
  inputs,
  options,
  expect,
});

const samples: Sample[] = [
  gives("repeat on lines", { text: "ab" }, "ab\nab\nab", { count: 3 }),
  gives("own separator", { text: "x" }, "x, x", { count: 2, separator: ", " }),
  gives("numbered", { text: "item {n}" }, "item 1\nitem 2", { count: 2 }),
  gives("braces left alone", { text: "{n}" }, "{n}{n}", { count: 2, separator: "", number: false }),
  gives("cross join", { text: "red\nblue", second: "S\nM" }, "red S\nred M\nblue S\nblue M", { mode: "combine" }),
  gives("three lists", { text: "a", second: "b\nc", third: "d" }, "a-b-d;a-c-d", { mode: "combine", joiner: "-", separator: ";" }),
  { name: "one list", inputs: { text: "a" }, options: { mode: "combine" }, error: "invalid_input" },
  { name: "empty", inputs: { text: "" }, error: "invalid_input" },
  { name: "too long", inputs: { text: "a".repeat(10_000) }, options: { count: 10_000 }, error: "too_large" },
  { name: "too many pairs", inputs: { text: "a\n".repeat(400), second: "b\n".repeat(400) }, options: { mode: "combine" }, error: "too_large" },
];
export default samples;
