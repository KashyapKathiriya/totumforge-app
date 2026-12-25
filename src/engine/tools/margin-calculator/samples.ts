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
  reads(
    "from a price",
    { cost: "60", value: "100", tax: "20", fixed: "1000", target: "" },
    {
      "Price with tax": "120.00",
      "Margin (profit ÷ price)": "40.00%",
      "Markup (profit ÷ cost)": "66.67%",
      "Units to break even": "25",
    },
  ),
  reads("from a margin", { cost: "60", know: "margin", value: "25" }, { "Price before tax": "80.00" }),
  reads("from a markup", { cost: "60", know: "markup", value: "50" }, { "Price before tax": "90.00" }),
  reads("tax inside the price", { cost: "50", value: "120", tax: "20", taxIn: true }, { "Price before tax": "100.00" }),
  { name: "margin of 100", options: { know: "margin", value: "100" }, error: "invalid_input" },
  { name: "never breaks even", options: { cost: "10", value: "5", fixed: "100" }, error: "invalid_input" },
];
export default samples;
