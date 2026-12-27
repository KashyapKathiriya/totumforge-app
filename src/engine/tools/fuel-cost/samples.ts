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
  gives({ distance: "500 km", efficiency: "6 L/100km", price: "1.50" }, { people: 3 }, { "Total cost": "45.00", "Cost per person": "15.00" }),
  gives({ distance: "300 miles", efficiency: "30 mpg", price: "$3.50/gal" }, {}, { "Total cost": "$35.00", "Fuel used": "37.85 L (10 US gal)" }),
  gives({ distance: "300 miles", efficiency: "30 mpg", price: "$3.50" }, {}, { "Total cost": "$35.00" }),
  gives({ distance: "100 km", efficiency: "18 kWh/100km", price: "€0.30 per kWh" }, { round: true }, { "Total cost": "€10.80" }),
  gives({ hours: "10 h", rate: "1.5 kW", price: "0.20" }, { measure: "hours" }, { "Total cost": "3.00", "Cost per hour": "0.30" }),
  gives({ hours: "90 min", rate: "4 L/h", price: "2 EUR/L" }, { measure: "hours" }, { "Total cost": "12.00 EUR" }),
  { name: "bad efficiency", inputs: { distance: "10 km", efficiency: "7", price: "1" }, error: "invalid_input" },
  { name: "wrong price unit", inputs: { distance: "10 km", efficiency: "7 L/100km", price: "1/kWh" }, error: "invalid_input" },
  { name: "zero", inputs: { distance: "0", efficiency: "7 L/100km", price: "1" }, error: "invalid_input" },
  gives({ distance: "100 km", efficiency: "10 L/100km", price: "15,000" }, {}, { "Total cost": "150,000.00" }),
  gives({ distance: "100 km", efficiency: "10 L/100km", price: "1,659" }, {}, { "Total cost": "16.59" }),
];
export default samples;
