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
  reads("four bands", { bands: "yellow violet red gold" }, { Resistance: "4.7 kΩ", Tolerance: "±5%" }),
  reads("six bands", { bands: "brown black black brown brown red" }, { Resistance: "1 kΩ", "Temperature coefficient": "50 ppm/K" }),
  reads(
    "value to colors",
    { mode: "bands", resistance: "4k7", tolerance: "5" },
    {
      "4 bands": "yellow violet red gold",
      "5 bands": "yellow violet black brown gold",
    },
  ),
  reads("small value", { mode: "bands", resistance: "0.47", tolerance: "1" }, { "4 bands": "yellow violet silver brown" }),
  reads("ohm from V and R", { mode: "ohm", voltage: "12", resistance: "1k", current: "", power: "" }, { Current: "12 mA", Power: "144 mW" }),
  reads("ohm from P and R", { mode: "ohm", voltage: "", resistance: "100", current: "", power: "1" }, { Voltage: "10 V", Current: "100 mA" }),
  { name: "one value", options: { mode: "ohm", voltage: "5", resistance: "", current: "", power: "" }, error: "invalid_input" },
  { name: "bad color", options: { bands: "pink pink pink" }, error: "invalid_input" },
  { name: "too few bands", options: { bands: "red" }, error: "invalid_input" },
  reads(
    "the other ohm and micro signs",
    { mode: "ohm", voltage: "", resistance: "4.7 k\u2126", current: "10 \u03bcA", power: "" },
    { Voltage: "47 mV" },
  ),
];
export default samples;
