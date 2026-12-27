import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (name: string, rates: string, options: OptionValues, rows: Record<string, string>): Sample => ({
  name,
  inputs: { rates },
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
  reads("from the base", "USD 1.10\nJPY: 160", { amount: "10" }, { USD: "11.00", JPY: "1,600.00" }),
  reads("between two others", "USD=1.25\nGBP 0.8", { amount: "100", from: "usd", to: "gbp" }, { GBP: "64.00", EUR: "80.00", "1 USD in GBP": "0.64" }),
  reads("comments and thousands", "# today\nIDR 17,500", { amount: "2" }, { IDR: "35,000.00" }),
  { name: "no rates", inputs: { rates: "" }, error: "invalid_input" },
  { name: "decimal comma is refused", inputs: { rates: "USD 1,09" }, error: "invalid_input" },
  { name: "unknown code", inputs: { rates: "USD 1.1" }, options: { to: "CHF" }, error: "invalid_input" },
  { name: "zero rate", inputs: { rates: "USD 0" }, error: "invalid_input" },
  reads("a small value keeps its digits", "BTC 0.000015", { amount: "1" }, { BTC: "0.000015" }),
];
export default samples;
