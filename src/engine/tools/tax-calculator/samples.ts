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
  gives("adds tax", {}, ["1,180.00", "1,000.00", "180.00"]),
  gives("takes tax out", { options: { amount: "1180", mode: "remove" } }, ["1,000.00", "1,180.00", "180.00"]),
  gives("halves add up", { options: { amount: "0.5", rate: "10", split: "halves" } }, ["0.55", "0.50", "0.05", "0.03", "0.02"]),
  { name: "not a number", options: { amount: "abc" }, error: "invalid_input" },
];
export default samples;
