import type { OptionValues, Sample } from "../../core/contract";

const makes = (text: string, expect: string, options: OptionValues = {}): Sample => ({ name: text.slice(0, 30), inputs: { text }, options, expect });

const samples: Sample[] = [
  makes("Crème Brûlée & more!", "creme-brulee-and-more"),
  makes("Straße in Łódź", "strasse-in-lodz"),
  makes("Don't Stop", "dont-stop"),
  makes("One\n\n  Two  ", "one\ntwo"),
  makes("Keep Case", "Keep_Case", { separator: "_", lower: false }),
  makes("alpha beta gamma", "alpha-beta", { length: 12 }),
  makes("extraordinarily", "extraord", { length: 8 }),
  makes("Привет мир", "привет-мир"),
  makes("!!!", ""),
];
export default samples;
