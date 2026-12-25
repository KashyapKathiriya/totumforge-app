import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "resistor-calculator",
  ref: "CAL-22",
  name: "Resistor and Ohm’s law",
  description: "Read color bands and work out V, I, R and P",
  category: "calculate",
  aliases: ["resistor color code", "ohms law", "voltage current power", "electronics"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Work out",
      default: "decode",
      choices: [
        { value: "decode", label: "Value from colors" },
        { value: "bands", label: "Colors from value" },
        { value: "ohm", label: "Ohm’s law" },
      ],
    },
    { id: "bands", type: "text", label: "Band colors", default: "yellow violet red gold", when: { option: "mode", is: ["decode"] } },
    { id: "resistance", type: "text", label: "Resistance", default: "", placeholder: "4.7k", when: { option: "mode", is: ["bands", "ohm"] } },
    {
      id: "tolerance",
      type: "choice",
      label: "Tolerance",
      default: "5",
      when: { option: "mode", is: ["bands"] },
      choices: ["0.1", "0.5", "1", "2", "5", "10"].map((value) => ({ value, label: `±${value}%` })),
    },
    { id: "voltage", type: "text", label: "Voltage (V)", default: "12", when: { option: "mode", is: ["ohm"] }, hint: "Fill in any two of the four" },
    { id: "current", type: "text", label: "Current (A)", default: "20m", when: { option: "mode", is: ["ohm"] } },
    { id: "power", type: "text", label: "Power (W)", default: "", when: { option: "mode", is: ["ohm"] } },
  ],
});
