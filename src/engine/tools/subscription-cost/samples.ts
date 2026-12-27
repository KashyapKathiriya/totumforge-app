import type { Output, Sample } from "../../core/contract";

const reads = (name: string, list: string, rows: Record<string, string>): Sample => ({
  name,
  inputs: { list },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  reads("month and year", "Music, 10, monthly, Fun\nCloud, 120, yearly, Work", {
    Total: "20.00 a month, 240.00 a year",
    Fun: "10.00 a month, 120.00 a year",
    Work: "10.00 a month, 120.00 a year",
  }),
  reads("header, tabs and defaults", "Name\tPrice\nGym\t$30", { Other: "30.00 a month, 360.00 a year" }),
  reads("every few months", "Box, 30, every 3 months", { Total: "10.00 a month, 120.00 a year" }),
  reads("semicolons", "Paper; 1,200; yearly", { Total: "100.00 a month, 1,200.00 a year" }),
  { name: "no price", inputs: { list: "Music, free" }, error: "invalid_input" },
  { name: "odd period", inputs: { list: "Music, 5, sometimes" }, error: "invalid_input" },
  { name: "empty", inputs: { list: "" }, error: "invalid_input" },
  reads("every month", "Music, 10, every month", { Total: "10.00 a month, 120.00 a year" }),
];
export default samples;
