import type { Output, Sample } from "../../core/contract";

const gives = (mode: string, a: string, b: string, values: string[], people = 1): Sample => ({
  name: `${mode} ${a} ${b}`,
  inputs: { a, b },
  options: { mode, people },
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.map((row) => row.value).join(" / ") : output.kind;
    if (found !== values.join(" / ")) throw new Error(found);
  },
});

const samples: Sample[] = [
  gives("of", "15", "2,400", ["360"]),
  gives("of", "0.1", "0.2", ["0.0002"]),
  gives("share", "30", "120", ["25%"]),
  gives("change", "80", "100", ["+25%", "20"]),
  gives("change", "100", "80", ["-20%", "-20"]),
  gives("off", "25%", "₹200", ["150", "50"]),
  gives("on", "10", "90", ["99", "9", "33"], 3),
  gives("before", "18", "118", ["100", "18"]),
  { name: "zero", inputs: { a: "0", b: "5" }, options: { mode: "change" }, error: "invalid_input" },
  { name: "words", inputs: { a: "ten", b: "5" }, error: "invalid_input" },
  gives("of", "0.001", "0.01", ["0.0000001"]),
];
export default samples;
