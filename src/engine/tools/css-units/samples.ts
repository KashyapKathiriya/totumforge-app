import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (value: string, label: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${value} ${label}`,
  inputs: { value },
  options,
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.find((row) => row.label === label)?.value : undefined;
    if (found !== expect) throw new Error(`${found}`);
  },
});

const samples: Sample[] = [
  gives("24px", "rem", "1.5rem"),
  gives("2rem", "px", "20px", { root: 10 }),
  gives("10vw", "px", "144px"),
  gives("12pt", "px", "16px"),
  gives("150%", "px", "30px", { parent: 20 }),
  gives("16px 24px", "Fluid value", "clamp(1rem, 0.8261rem + 0.7729vw, 1.5rem)", { narrow: 360, wide: 1395 }),
  gives("clamp(1rem, 0.5rem + 2vw, 2rem)", "At this width", "32px"),
  { name: "empty", inputs: { value: "" }, error: "invalid_input" },
  { name: "unknown unit", inputs: { value: "3ft" }, error: "invalid_input" },
  { name: "too many", inputs: { value: "1px 2px 3px" }, error: "invalid_input" },
  gives("1rem + 2vw", "px", "44.8px"),
];
export default samples;
