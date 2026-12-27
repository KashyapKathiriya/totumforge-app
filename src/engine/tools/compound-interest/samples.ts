import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (name: string, options: OptionValues, rows: Record<string, string>): Sample => ({
  name,
  options: { show: "summary", ...options },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  reads("yearly", { start: "1000", deposit: "0", rate: "10", years: "2", often: "1" }, { "Final balance": "1,210.00" }),
  reads("monthly", { start: "1000", deposit: "", rate: "12", years: "1", often: "12" }, { "Final balance": "1,126.83" }),
  reads("deposits only", { start: "0", deposit: "100", rate: "0", years: "1" }, { "Final balance": "1,200.00", "Interest earned": "0.00" }),
  reads("inflation", { start: "110", deposit: "0", rate: "0", years: "1", inflation: "10" }, { "In today's money": "100.00" }),
  {
    name: "chart",
    expect: (output) => {
      if (output.kind !== "file" || output.file.type !== "image/svg+xml") throw new Error("Not a chart");
    },
  },
  {
    name: "table",
    options: { show: "table", years: "3" },
    expect: (output) => {
      if (output.kind !== "text" || output.value.split("\n").length !== 5) throw new Error("Bad table");
    },
  },
  { name: "bad years", options: { years: "500" }, error: "invalid_input" },
  { name: "part of a year", options: { years: "2.5" }, error: "invalid_input" },
];
export default samples;
