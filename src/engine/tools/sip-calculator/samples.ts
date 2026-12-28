import type { Output, Sample } from "../../core/contract";

const gives = (name: string, given: Omit<Sample, "name" | "expect">, values: string[]): Sample => ({
  name,
  ...given,
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.map((row) => row.value).join(" | ") : output.kind;
    if (found !== values.join(" | ")) throw new Error(found);
  },
});

const samples: Sample[] = [
  gives("ten years at 12%", {}, ["1,161,695.38", "600,000.00", "561,695.38"]),
  gives("no return", { options: { monthly: "100", rate: "0", years: "2", step: "10" } }, ["2,520.00", "2,520.00", "0.00"]),
  { name: "half a year", options: { years: "1.5" }, error: "invalid_input" },
];
export default samples;
