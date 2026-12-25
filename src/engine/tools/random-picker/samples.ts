import type { OptionValues, Output, Sample } from "../../core/contract";

const looks = (name: string, list: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  inputs: { list },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !pattern.test(output.value)) throw new Error(output.kind === "text" ? output.value : output.kind);
  },
});

const samples: Sample[] = [
  looks("one", "a\nb\nc", {}, /^[abc]$/),
  looks("two different", "a\nb", { count: 2 }, /^(a\nb|b\na)$/),
  looks("shuffle", "x\n\nx", { action: "shuffle" }, /^x\nx$/),
  looks("teams", "a\nb\nc", { action: "teams", count: 2 }, /^Team 1\n[abc]\n[abc]\n\nTeam 2\n[abc]$/),
  looks("dice", "3d6", {}, /^[1-6], [1-6], [1-6]$/),
  { name: "empty", inputs: { list: " " }, error: "invalid_input" },
  { name: "no dice", inputs: { list: "0d6" }, error: "invalid_input" },
];
export default samples;
