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
  reads("a 30 year mortgage", { amount: "200000", rate: "6", years: "30" }, { "Monthly payment": "1,199.10" }),
  reads(
    "no interest",
    { amount: "1200", rate: "0", years: "1" },
    { "Monthly payment": "100.00", "Total interest": "0.00", "Paid off after": "1 year" },
  ),
  reads("extra payments", { amount: "1200", rate: "0", years: "1", extra: "100" }, { "Paid off after": "6 months", "Time saved": "6 months" }),
  reads("compares", { otherRate: "0", amount: "1200", rate: "0", years: "1" }, { "Other loan: total interest": "0.00" }),
  {
    name: "schedule ends at zero",
    options: { show: "schedule", amount: "1000", rate: "12", years: "1" },
    expect: (output) => {
      if (output.kind !== "text" || output.value.split("\n").length !== 13 || !output.value.endsWith(" 0.00")) throw new Error("Bad schedule");
    },
  },
  {
    name: "chart",
    options: { show: "chart" },
    expect: (output) => {
      if (output.kind !== "file" || output.file.type !== "image/svg+xml") throw new Error("Not a chart");
    },
  },
  { name: "words", options: { amount: "lots" }, error: "invalid_input" },
  { name: "negative rate", options: { rate: "-1" }, error: "invalid_input" },
];
export default samples;
