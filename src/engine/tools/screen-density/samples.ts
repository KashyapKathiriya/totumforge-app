import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (name: string, options: OptionValues, rows: Record<string, string>): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  reads("27 inch 1440p", { width: "2560", height: "1440", diagonal: "27" }, { "Pixel density": "108.8 PPI", "Screen size": "23.53 in × 13.24 in" }),
  reads("metric", { width: "300", height: "400", diagonal: "12.7", unit: "cm", distance: "" }, { "Pixel density": "100 PPI" }),
  reads("far away", { distance: "1000" }, { "Sharpness there": "Single pixels are hard to see" }),
  { name: "zero size", options: { diagonal: "0" }, error: "invalid_input" },
  { name: "words", options: { width: "wide" }, error: "invalid_input" },
];
export default samples;
