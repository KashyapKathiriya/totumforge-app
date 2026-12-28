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
  gives("some to spare", {}, ["84%", "6 classes"]),
  gives("behind", { options: { attended: "30", held: "50" } }, ["60%", "30 classes"]),
  gives("exactly there", { options: { attended: "3", held: "4" } }, ["75%", "0 classes"]),
  { name: "more attended than held", options: { attended: "9", held: "8" }, error: "invalid_input" },
];
export default samples;
