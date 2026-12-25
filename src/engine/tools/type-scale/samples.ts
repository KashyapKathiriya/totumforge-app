import type { OptionValues, Output, Sample } from "../../core/contract";

const matches = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: async (output: Output) => {
    const text = output.kind === "text" ? output.value : output.kind === "file" ? await output.file.blob.text() : "";
    if (!pattern.test(text)) throw new Error(text);
  },
});

const samples: Sample[] = [
  matches("fluid", {}, /--text-base: clamp\(1rem, .+vw, 1.125rem\);/),
  matches("fixed", { fluid: false, ratio: "1.25" }, /--text-lg: 1.25rem;\n {2}--text-base: 1rem;\n {2}--text-sm: 0.8rem;/),
  // From 16px at 360 to 18px at 1280 the slope is 2/920, and the start is 15.217px.
  matches("clamp numbers", { above: 0, below: 0 }, /clamp\(1rem, 0.9511rem \+ 0.2174vw, 1.125rem\)/),
  matches("Tailwind", { output: "tailwind" }, /^@theme \{\n {2}--text-/),
  matches("tokens", { output: "json" }, /"\$type": "dimension"/),
  matches("preview", { output: "svg", text: "A & B" }, /A &amp; B/),
  matches("custom ratio", { ratio: "custom", custom: "2", fluid: false }, /--text-lg: 2rem;/),
  { name: "bad ratio", options: { ratio: "custom", custom: "1" }, error: "invalid_input" },
  { name: "widths swapped", options: { narrow: 1200, wide: 600 }, error: "invalid_input" },
];
export default samples;
