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
  gives("from a year", {}, ["60,000.00", "5,000.00", "1,153.85", "230.77", "28.85"]),
  gives("from an hour", { options: { pay: "20", per: "hour" } }, ["41,600.00", "3,466.67", "800.00", "160.00", "20.00"]),
  { name: "too many hours", options: { hours: "200" }, error: "invalid_input" },
];
export default samples;
