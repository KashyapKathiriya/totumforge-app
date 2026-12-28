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
  gives("letter grades", { inputs: { courses: "Maths, A, 4\nPhysics, B+, 3\nEnglish, A-, 2\nLab, B, 1" } }, ["3.63", "10"]),
  gives("points out of ten", { inputs: { courses: "Maths, 9, 4\nLab, 7, 2" }, options: { scale: "10" } }, ["8.33", "6"]),
  { name: "an unknown grade", inputs: { courses: "Maths, Z, 4" }, error: "invalid_input" },
];
export default samples;
