import type { OptionValues, Sample } from "../../core/contract";

const changes = (find: string, replace: string, text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${find} → ${replace}`,
  inputs: { find, replace, text },
  options,
  expect,
});

const samples: Sample[] = [
  changes("oak", "ash", "Oak and oak", "ash and ash"),
  changes("oak", "ash", "Oak and oak", "Oak and ash", { case: true }),
  changes("a.b", "x", "a.b acb", "x acb"),
  changes("a.b", "x", "a.b acb", "x x", { regex: true }),
  changes("(\\d+)mm", "$1 mm", "18mm", "18 mm", { regex: true }),
  changes("cost", "$1", "cost", "$1"),
  changes("cat", "dog", "cat concat cat.", "dog concat dog.", { word: true }),
  changes(" ", "", "a b c", "abc"),
  changes("", "x", "same", "same"),
  { name: "bad pattern", inputs: { find: "(", replace: "", text: "a" }, options: { regex: true }, error: "invalid_input" },
];
export default samples;
