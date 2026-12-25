import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "measure", is });

export default defineTool({
  slug: "fuel-cost",
  ref: "CAL-25",
  name: "Fuel and electricity cost",
  description: "Price a trip or running time, and split it",
  category: "calculate",
  aliases: ["fuel cost", "trip cost", "petrol", "gas mileage", "ev charging cost", "electricity bill", "mpg"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "distance", kind: "text", label: "Distance", placeholder: "450 km or 280 miles", sample: "450 km", field: "text", when: only("distance") },
    {
      id: "efficiency",
      kind: "text",
      label: "Efficiency",
      placeholder: "6.5 L/100km, 35 mpg or 18 kWh/100km",
      sample: "6.5 L/100km",
      field: "text",
      when: only("distance"),
    },
    { id: "hours", kind: "text", label: "Running time", placeholder: "6 h, 90 min or 2:30", sample: "6 h", field: "text", when: only("hours") },
    { id: "rate", kind: "text", label: "Use each hour", placeholder: "2.5 L/h or 1.5 kW", sample: "1.5 kW", field: "text", when: only("hours") },
    { id: "price", kind: "text", label: "Price", placeholder: "Per litre, gallon or kWh, such as 1.65", sample: "1.65", field: "text" },
  ],
  options: [
    {
      id: "measure",
      type: "choice",
      label: "Cost of",
      default: "distance",
      choices: [
        { value: "distance", label: "A distance" },
        { value: "hours", label: "Running time" },
      ],
    },
    { id: "people", type: "range", label: "People sharing", default: 1, min: 1, max: 100, typed: true },
    { id: "round", type: "switch", label: "There and back", default: false, hint: "Doubles the distance or time" },
  ],
});
