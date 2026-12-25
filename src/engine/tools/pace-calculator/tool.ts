import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "mode", is });

export default defineTool({
  slug: "pace-calculator",
  ref: "CAL-24",
  name: "Running pace",
  description: "Work out pace, time or distance, with splits",
  category: "calculate",
  aliases: ["pace", "splits", "running", "marathon", "race time", "min per km"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "distance",
      kind: "text",
      label: "Distance",
      placeholder: "10 km, 5 mi or half marathon",
      sample: "10 km",
      field: "text",
      when: only("pace", "time"),
    },
    { id: "time", kind: "text", label: "Time", placeholder: "50:00 or 1:45:00", sample: "52:30", field: "text", when: only("pace", "distance") },
    {
      id: "pace",
      kind: "text",
      label: "Pace",
      placeholder: "5:15 /km or 8:30 /mi",
      sample: "5:15 /km",
      field: "text",
      when: only("time", "distance"),
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Work out",
      default: "pace",
      choices: [
        { value: "pace", label: "Pace" },
        { value: "time", label: "Time" },
        { value: "distance", label: "Distance" },
      ],
    },
    {
      id: "unit",
      type: "choice",
      label: "Unit",
      default: "km",
      choices: [
        { value: "km", label: "Kilometres" },
        { value: "mi", label: "Miles" },
      ],
      hint: "For splits, and for numbers without a unit",
    },
    { id: "splits", type: "switch", label: "Show splits", default: true },
  ],
});
