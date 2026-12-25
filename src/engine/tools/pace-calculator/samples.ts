import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (inputs: Record<string, string>, options: OptionValues, rows: Record<string, string>): Sample => ({
  name: Object.values(inputs).join(" "),
  inputs,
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
  gives({ distance: "10 km", time: "50:00" }, {}, { "Pace per km": "5:00", "Pace per mile": "8:03", "Split 10 km": "50:00" }),
  gives({ distance: "marathon", pace: "5:00 /km" }, { mode: "time" }, { Time: "3:30:59", "Finish 42.195 km": "3:30:59" }),
  gives({ time: "1h 0m", pace: "6:00" }, { mode: "distance" }, { Distance: "10 km (6.214 mi)" }),
  gives({ distance: "3.1", time: "24:48" }, { unit: "mi" }, { "Pace per mile": "8:00", "Split 3 mi": "24:00" }),
  gives({ distance: "400 m", time: "1:30" }, { splits: false }, { "Pace per km": "3:45" }),
  { name: "bad distance", inputs: { distance: "far", time: "50:00" }, error: "invalid_input" },
  { name: "bad time", inputs: { distance: "5k", time: "quick" }, error: "invalid_input" },
  { name: "bad pace", inputs: { distance: "5k", pace: "5" }, options: { mode: "time" }, error: "invalid_input" },
];
export default samples;
