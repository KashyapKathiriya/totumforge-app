import type { OptionValues, Sample } from "../../core/contract";

const does = (options: OptionValues, text: string, expect: string): Sample => ({
  name: `${options.action}: ${text.slice(0, 20)}`,
  inputs: { text },
  options,
  expect,
});

const samples: Sample[] = [
  does({ action: "sort" }, "b10\nb9\na", "a\nb9\nb10"),
  does({ action: "sortDown" }, "a\nc\nb", "c\nb\na"),
  does({ action: "length" }, "ccc\na\nbb", "a\nbb\nccc"),
  does({ action: "reverse" }, "1\r\n2\r\n3\r\n", "3\n2\n1"),
  does({ action: "unique", trim: true }, "oak \noak\nash", "oak\nash"),
  does({ action: "number" }, "a\nb", "1. a\n2. b"),
  does({ action: "wrap", before: "'", after: "'," }, "a", "'a',"),
  does({ action: "join" }, "a\nb", "a, b"),
  does({ action: "split", separator: "\\t" }, "a\tb", "a\nb"),
  does({ action: "sort", empty: true }, "b\n\n  \na", "a\nb"),
  does({ action: "shuffle" }, "only", "only"),
  does({ action: "sort" }, "", ""),
  does({ action: "sort" }, "9007199254740993\n9007199254740992\n5", "5\n9007199254740992\n9007199254740993"),
  does({ action: "sort" }, "-119\n\n-225\n0.5\n0.25", "\n-225\n-119\n0.25\n0.5"),
];
export default samples;
