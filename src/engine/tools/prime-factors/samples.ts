import type { Output, Sample } from "../../core/contract";

const gives = (numbers: string, values: string[]): Sample => ({
  name: numbers,
  inputs: { numbers },
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.map((row) => row.value).join(" | ") : output.kind;
    if (found !== values.join(" | ")) throw new Error(found);
  },
});

const samples: Sample[] = [
  gives("360", ["2³ × 3² × 5", "1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45, 60, 72, 90, 120, 180, 360"]),
  gives("97", ["Prime", "1, 97"]),
  gives("1", ["Neither prime nor composite", "1"]),
  gives("12, 18", ["2² × 3", "2 × 3²", "6", "36"]),
  gives("9999999999971", ["Prime", "1, 9999999999971"]),
  { name: "zero", inputs: { numbers: "0" }, error: "invalid_input" },
  { name: "too big", inputs: { numbers: "1e20" }, error: "invalid_input" },
];
export default samples;
