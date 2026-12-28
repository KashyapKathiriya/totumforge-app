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
  gives("to a percentage", {}, ["77.9%"]),
  gives("and back", { options: { way: "cgpa", value: "77.9" } }, ["8.2"]),
  gives("with the other formula", { options: { formula: "minus", value: "8.25" } }, ["75%"]),
  { name: "a CGPA over ten", options: { value: "11" }, error: "invalid_input" },
];
export default samples;
