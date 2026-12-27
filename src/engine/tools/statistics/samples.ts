import type { Output, Sample } from "../../core/contract";

const gives = (numbers: string, rows: Record<string, string>): Sample => ({
  name: numbers,
  inputs: { numbers },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  gives("2 4 4 4 5 5 7 9", { Sum: "40", Mean: "5", Median: "4.5", Mode: "4", "Deviation, all": "2" }),
  gives("1,2,3,4", { Median: "2.5", "Lower quartile": "1.75", Mode: "No value repeats" }),
  gives("1,250\n750", { Sum: "2,000" }),
  gives("3, 1, 2", { Smallest: "1", Largest: "3" }),
  gives("0.1 0.2", { Sum: "0.3" }),
  gives("7", { "Deviation, sample": "Needs two numbers" }),
  { name: "word", inputs: { numbers: "1 two" }, error: "invalid_input" },
  { name: "empty", inputs: { numbers: " " }, error: "invalid_input" },
  gives("100,200,300", { Sum: "600", Mean: "200" }),
  gives("0.0000001 0.0000003", { Mean: "0.0000002", Largest: "0.0000003" }),
  { ...gives(Array.from({ length: 200_000 }, (_, i) => i).join(" "), { Median: "99,999.5" }), name: "a long list" },
];
export default samples;
