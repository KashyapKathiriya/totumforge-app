import type { Output, Sample } from "../../core/contract";

const gives = (inputs: Record<string, string>, mode: string, rows: Record<string, string>): Sample => ({
  name: Object.values(inputs).join(" "),
  inputs,
  options: { mode },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  gives({ from: "2026-12-25", to: "2027-03-31" }, "between", { Days: "96", "Calendar time": "3 months, 6 days", Weekdays: "68" }),
  gives({ from: "2027-03-31", to: "2026-12-25" }, "between", { Days: "96" }),
  gives({ from: "2024-02-28", to: "2024-03-01" }, "between", { Days: "2" }),
  gives({ from: "2026-12-25", to: "2026-12-25" }, "between", { "Calendar time": "The same day", Weekdays: "0" }),
  gives({ from: "2027-01-31", amount: "1 month" }, "add", { Date: "2027-02-28" }),
  gives({ from: "2026-12-25", amount: "3 weeks 2 days" }, "add", { Date: "2027-01-17" }),
  gives({ from: "2026-03-15", amount: "-1 month 2 days" }, "add", { Date: "2026-02-13" }),
  gives({ from: "2026-12-31", amount: "0 days" }, "add", { "ISO week": "2026-W53" }),
  { name: "not a date", inputs: { from: "2026-02-30", to: "2026-03-01" }, error: "invalid_input" },
  { name: "not an amount", inputs: { from: "2026-02-01", amount: "soon" }, options: { mode: "add" }, error: "invalid_input" },
  { name: "before year 1", inputs: { from: "2026-12-25", amount: "-5000 years" }, options: { mode: "add" }, error: "too_large" },
];
export default samples;
