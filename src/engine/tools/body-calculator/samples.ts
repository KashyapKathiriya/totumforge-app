import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (weight: string, height: string, age: string, rows: Record<string, string>, options: OptionValues = {}): Sample => ({
  name: `${weight} ${height} ${age}`,
  inputs: { weight, height, age },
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
  gives("70 kg", "175 cm", "30", { BMI: "22.9", "Energy at rest": "1,480 kcal (6200 kJ) a day" }, { sex: "female" }),
  gives("80", "1.80", "40", { BMI: "24.7", "Energy at rest": "1,730 kcal (7240 kJ) a day" }, { sex: "male" }),
  gives("154 lb", "5 ft 9 in", "25", { BMI: "22.7", "Healthy weight for this height": "125 lb to 169 lb" }, { units: "us" }),
  gives("11 st", "5'10\"", "50", { BMI: "22.1" }),
  gives("45 kg", "170 cm", "19", { "BMI group": "Underweight" }),
  gives("110 kg", "170 cm", "60", { "BMI group": "Obesity" }),
  { name: "child", inputs: { weight: "40 kg", height: "150 cm", age: "12" }, error: "invalid_input" },
  { name: "bad weight", inputs: { weight: "heavy", height: "150 cm", age: "30" }, error: "invalid_input" },
  { name: "bad height", inputs: { weight: "60", height: "9", age: "30" }, error: "invalid_input" },
];
export default samples;
