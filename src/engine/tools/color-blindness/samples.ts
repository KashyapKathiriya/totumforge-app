import type { OptionValues, Output, Sample } from "../../core/contract";

const check = (name: string, colors: string, options: OptionValues, test: (svg: string, facts: string[]) => boolean): Sample => ({
  name,
  inputs: { colors },
  options,
  expect: async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const svg = await output.file.blob.text();
    if (!test(svg, output.facts)) throw new Error(output.facts.join() + svg);
  },
});

const samples: Sample[] = [
  check("four simulations", "#d62728\n#2ca02c", {}, (svg) => svg.includes("Protanopia") && svg.includes("Tritanopia")),
  check("one type", "red, green", { type: "deutan" }, (svg) => svg.includes("Deuteranopia") && !svg.includes("Protanopia")),
  check("finds a confused pair", "#c04000\n#5a7a00", { type: "deutan" }, (_, facts) => facts[1].startsWith("Hard to tell")),
  check("white and black stay", "#ffffff\n#000000", {}, (svg) => svg.split('fill="#ffffff"').length === 6),
  check("no strength changes nothing", "#d62728", { strength: 0 }, (svg) => svg.split('fill="#d62728"').length === 6),
  { name: "empty", inputs: { colors: "" }, error: "invalid_input" },
  { name: "not a color", inputs: { colors: "plank" }, error: "invalid_input" },
  { name: "too many", inputs: { colors: "red\n".repeat(30) }, error: "too_large" },
];
export default samples;
