import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !pattern.test(output.value)) throw new Error(`Unexpected: ${output.kind === "text" ? output.value : output.kind}`);
  },
});

const samples: Sample[] = [
  gives("classic words", { unit: "words", count: 5 }, /^lorem ipsum dolor sit amet$/),
  gives("fewer words than the opening", { unit: "words", count: 2 }, /^lorem ipsum$/),
  gives("paragraphs", { count: 2 }, /^Lorem ipsum dolor sit amet [^\n]+\.\n\n[A-Z][^\n]+\.$/),
  gives("html", { count: 1, html: true }, /^<p>Lorem [^<]+<\/p>$/),
  gives("list", { unit: "list", count: 2, classic: false }, /^- [A-Z][a-z ]+\n- [A-Z][a-z ]+$/),
  gives("sentences", { unit: "sentences", count: 3 }, /^([A-Z][a-z ]+\. ?){3}$/),
];
export default samples;
