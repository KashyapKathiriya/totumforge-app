import type { OptionValues, Output, Sample } from "../../core/contract";

const text = (output: Output) => (output.kind === "text" ? output.value : "");
const check = (name: string, color: string, options: OptionValues, test: (value: string) => boolean): Sample => ({
  name,
  inputs: { color },
  options,
  expect: (output) => {
    if (!test(text(output))) throw new Error(text(output));
  },
});

const samples: Sample[] = [
  check("analogous list", "#6b4eff", {}, (v) => v.split("\n").length === 5 && v.startsWith("#6b4eff")),
  check("complementary", "#ff0000", { harmony: "complementary" }, (v) => v.split("\n").length === 2),
  check("monochrome", "teal", { harmony: "monochrome" }, (v) => new Set(v.split("\n")).size === 5),
  check("keeps locked colors", "#6b4eff", { harmony: "triadic", locked: "#222222" }, (v) => v.includes("#222222") && v.split("\n").length === 3),
  check("tints with 500 as base", "#6b4eff", { tints: true, export: "css" }, (v) => v.includes("--color-1-500: #6b4eff;")),
  check("Tailwind", "#6b4eff", { export: "tailwind" }, (v) => v.includes("--color-color-1: #6b4eff;")),
  check("tokens", "#6b4eff", { export: "json" }, (v) => JSON.parse(v)["color-1"].$value === "#6b4eff"),
  {
    name: "SVG",
    inputs: { color: "#6b4eff" },
    options: { export: "svg", tints: true },
    expect: async (output) => {
      if (output.kind !== "file" || !(await output.file.blob.text()).startsWith("<svg")) throw new Error("Expected SVG");
    },
  },
  { name: "not a color", inputs: { color: "x" }, error: "invalid_input" },
  { name: "bad locked color", inputs: { color: "red" }, options: { locked: "nope" }, error: "invalid_input" },
  {
    name: "gray has no harmony",
    inputs: { color: "#808080" },
    options: { harmony: "triadic" },
    expect: (output) => {
      if (!output.facts.some((fact) => fact.includes("no hue"))) throw new Error(output.facts.join());
    },
  },
];
export default samples;
