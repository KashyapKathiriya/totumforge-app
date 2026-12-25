import type { OptionValues, Output, Sample } from "../../core/contract";

const two = "#ff0000\n#0000ff";
const gives = (name: string, options: OptionValues, expect: string, colors = two): Sample => ({ name, inputs: { colors }, options, expect });
const file = (name: string, options: OptionValues, type: string): Sample => ({
  name,
  inputs: { colors: two },
  options,
  expect: async (output: Output) => {
    if (output.kind !== "file" || output.file.type !== type || output.file.blob.size < 60) throw new Error(`Expected ${type}`);
  },
});

const samples: Sample[] = [
  gives("linear sRGB", { space: "srgb" }, "background-image: linear-gradient(90deg, #ff0000 0%, #0000ff 100%);"),
  gives(
    "OKLab with fallback",
    {},
    "background-image: linear-gradient(90deg, #ff0000 0%, #0000ff 100%);\nbackground-image: linear-gradient(90deg in oklab, #ff0000 0%, #0000ff 100%);",
  ),
  gives(
    "spreads places",
    { space: "srgb", type: "conic", angle: 45 },
    "background-image: conic-gradient(from 45deg, #ff0000 0%, #00ff00 50%, #0000ff 100%);",
    "red\nlime\nblue",
  ),
  gives(
    "mesh",
    { type: "mesh" },
    "background-color: #ff0000;\nbackground-image:\n  radial-gradient(at 10% 20%, #ff0000 0, #ff000000 60%),\n  radial-gradient(at 85% 15%, #0000ff 0, #0000ff00 60%);",
    "red 10% 20%\nblue",
  ),
  file("PNG", { output: "png", width: 64, height: 32 }, "image/png"),
  file("mesh PNG", { output: "png", type: "mesh", width: 40, height: 40 }, "image/png"),
  file("SVG", { output: "svg", type: "radial", space: "oklch", hue: "longer" }, "image/svg+xml"),
  { name: "no conic SVG", inputs: { colors: two }, options: { output: "svg", type: "conic" }, error: "unsupported_format" },
  { name: "one color", inputs: { colors: "red" }, error: "invalid_input" },
  { name: "not a color", inputs: { colors: "red\nbirch" }, error: "invalid_input" },
];
export default samples;
