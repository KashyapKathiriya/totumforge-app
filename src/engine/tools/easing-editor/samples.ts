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
  matches("ease", {}, /cubic-bezier\(0.25, 0.1, 0.25, 1\);[\s\S]*linear\(0, .+, 1\);/),
  matches("straight line", { preset: "custom", curve: "0, 0, 1, 1" }, /linear\(0, 1\);/),
  matches("pasted CSS", { preset: "custom", curve: "cubic-bezier(0.1, 0.2, 0.3, 0.4)" }, /cubic-bezier\(0.1, 0.2, 0.3, 0.4\)/),
  matches("spring overshoots", { mode: "spring" }, /transition-duration: \d+ms;\n.*linear\(0, .*1\.\d+ .*, 1\);/),
  matches("critical spring", { mode: "spring", stiffness: 100, damping: 20 }, /linear\(0, /),
  matches("stiff damping", { mode: "spring", stiffness: 100, damping: 60 }, /linear\(0, /),
  matches("graph", { output: "svg" }, /<circle/),
  { name: "bad curve", options: { preset: "custom", curve: "2, 0, 1, 1" }, error: "invalid_input" },
  { name: "never settles", options: { mode: "spring", mass: 10, stiffness: 1000, damping: 1 }, error: "invalid_input" },
];
export default samples;
