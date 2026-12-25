import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "unit-converter",
  ref: "CAL-01",
  name: "Unit converter",
  description: "Type “5 ft 3 in to cm” and get the answer",
  category: "calculate",
  aliases: ["convert units", "length", "weight", "temperature", "kg to lb", "cm to inches", "km to miles", "celsius", "fahrenheit"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "amount", kind: "text", label: "Amount", placeholder: "5 ft 3 in to cm, 72 F or 3.5 kg", sample: "5 ft 3 in to cm", field: "text" }],
  options: [{ id: "digits", type: "range", label: "Significant digits", default: 6, min: 2, max: 12 }],
});
