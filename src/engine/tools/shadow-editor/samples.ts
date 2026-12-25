import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, options: OptionValues, expect: string): Sample => ({ name, options, expect });
const svg = (name: string, options: OptionValues, part: string): Sample => ({
  name,
  options,
  expect: async (output: Output) => {
    if (output.kind !== "file" || !(await output.file.blob.text()).includes(part)) throw new Error(`Missing ${part}`);
  },
});

const samples: Sample[] = [
  gives(
    "custom single",
    { preset: "custom", layers: 1, x: 0, y: 8, blur: 24, spread: -4, opacity: 20, color: "#000000" },
    "box-shadow: 0 8px 24px -4px #00000033;",
  ),
  gives("hard preset", { preset: "hard" }, "box-shadow: 6px 6px 0 0 #0f172a;"),
  gives("extra layer", { preset: "hard", extra: "inset 0 1 2 red" }, "box-shadow: 6px 6px 0 0 #0f172a,\n  inset 0 1px 2px 0 #ff0000;"),
  {
    name: "Tailwind",
    options: { output: "tailwind" },
    expect: (output) => {
      if (output.kind !== "text" || !output.value.startsWith("shadow-[0_1px_2px_0_#0f172a0f,0_4px")) throw new Error("Wrong class");
    },
  },
  svg("preview", { output: "svg" }, "feGaussianBlur"),
  svg("inset preview", { output: "svg", preset: "pressed" }, "<mask"),
  { name: "bad layer", options: { extra: "big shadow" }, error: "invalid_input" },
  { name: "bad color", options: { preset: "custom", color: "#zzz", extra: "0 0 4 nope" }, error: "invalid_input" },
];
export default samples;
