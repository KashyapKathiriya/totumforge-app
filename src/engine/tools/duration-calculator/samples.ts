import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (times: string, label: string, value: string, options: OptionValues = {}): Sample => ({
  name: `${times.replace(/\n/g, " ")} ${label}`,
  inputs: { times },
  options,
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.find((row) => row.label === label)?.value : output.kind;
    if (found !== value) throw new Error(String(found));
  },
});

const samples: Sample[] = [
  gives("1,5h", "Total", "1:30"),
  gives("8:15\n7h 50m\n-30m\n6:05", "Total", "21:40"),
  gives("90 min\n1.5 hours", "Decimal hours", "3"),
  gives("1d 2h 3m 4s", "Total", "26:03:04"),
  gives("-1:00", "Total", "-1:00"),
  gives("2 hrs and 15 mins", "Pay", "1,012.50", { rate: "450" }),
  { name: "word", inputs: { times: "lunch" }, error: "invalid_input" },
  { name: "bad minutes", inputs: { times: "1:75" }, error: "invalid_input" },
];
export default samples;
