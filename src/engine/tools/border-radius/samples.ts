import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, options: OptionValues, expect: string): Sample => ({ name, options, expect });
const matches = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: async (output: Output) => {
    const text = output.kind === "text" ? output.value : output.kind === "file" ? await output.file.blob.text() : "";
    if (!pattern.test(text)) throw new Error(text);
  },
});

const samples: Sample[] = [
  gives("all equal", { topLeft: 12, topRight: 12, bottomRight: 12, bottomLeft: 12 }, "border-radius: 12px;"),
  gives("four corners", { topLeft: 10, topRight: 20, bottomRight: 30, bottomLeft: 40 }, "border-radius: 10px 20px 30px 40px;"),
  gives("elliptical", { topLeft: 50, topRight: 50, bottomRight: 50, bottomLeft: 50, unit: "%", vertical: "20" }, "border-radius: 50% / 20%;"),
  matches("organic blob", { mode: "organic", seed: 7 }, /^border-radius: (\d+% ){3}\d+% \/ (\d+% ?){3,4};$|^border-radius: .+ \/ .+;$/),
  matches("path blob", { mode: "blob" }, /clip-path: path\("M.+Z"\);/),
  matches("hexagon", { mode: "clip" }, /^clip-path: polygon\(25% 0, 75% 0/),
  matches("custom preview", { mode: "clip", shape: "custom", points: "0 0, 100 0, 50 100", output: "svg" }, /<path d="M0 0L320 0L160 240Z"/),
  matches("corner preview", { output: "svg" }, /A24 24 0 0 1/),
  { name: "bad point", options: { mode: "clip", shape: "custom", points: "a b" }, error: "invalid_input" },
  { name: "too few points", options: { mode: "clip", shape: "custom", points: "0 0, 1 1" }, error: "invalid_input" },
];
export default samples;
