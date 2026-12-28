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
  gives("with a tip", {}, ["660.00", "240.00", "2,640.00"]),
  gives("uneven", { options: { bill: "100", tip: "0", people: "3" } }, ["33.33", "0.00", "100.00", "33.34"]),
  gives("rounded up", { options: { bill: "100", tip: "0", people: "3", round: true } }, ["34.00", "0.00", "100.00", "2.00"]),
  { name: "no people", options: { people: "0" }, error: "invalid_input" },
];
export default samples;
