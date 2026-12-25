import type { Output, Sample } from "../../core/contract";

const gives = (number: string, values: string[]): Sample => ({
  name: number,
  inputs: { number },
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.map((row) => row.value).join(" | ") : output.kind;
    if (found !== values.join(" | ")) throw new Error(found);
  },
});

const samples: Sample[] = [
  gives("2026", ["2,026", "MMXXVI", "two thousand twenty-six", "two thousand twenty-sixth"]),
  gives("mcmxcix", ["1,999", "MCMXCIX", "one thousand nine hundred ninety-nine", "one thousand nine hundred ninety-ninth"]),
  gives("20", ["20", "XX", "twenty", "twentieth"]),
  gives("0", ["0", "zero", "zeroth"]),
  gives("1,000,012", ["1,000,012", "one million twelve", "one million twelfth"]),
  { name: "IIII", inputs: { number: "IIII" }, error: "invalid_input" },
  { name: "decimal", inputs: { number: "1.5" }, error: "invalid_input" },
];
export default samples;
