import type { OptionValues, Output, Sample } from "../../core/contract";

const looks = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !pattern.test(output.value)) throw new Error("Unexpected shape");
  },
});

const samples: Sample[] = [
  looks("six words", { count: 1 }, /^[a-z]{3,8}(-[a-z]{3,8}){5}$/),
  looks("four lines", {}, /^([a-z-]+\n){3}[a-z-]+$/),
  looks("spaces and capitals", { count: 1, words: 3, separator: " ", capital: true }, /^[A-Z][a-z]+( [A-Z][a-z]+){2}$/),
  looks("with a digit", { count: 1, words: 4, number: true }, /^[a-z-]*\d[a-z-]*$/),
  looks("no separator", { count: 1, words: 3, separator: "" }, /^[a-z]{9,24}$/),
  {
    name: "entropy shown",
    options: { words: 6 },
    expect: (output) => {
      if (output.kind !== "text" || !/about 6\d bits/.test(output.facts[0])) throw new Error(output.kind === "text" ? output.facts[0] : "");
    },
  },
  { name: "long separator", options: { separator: "---------" }, error: "invalid_input" },
];
export default samples;
