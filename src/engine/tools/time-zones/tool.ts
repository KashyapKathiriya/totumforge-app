import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "mode", is });

export default defineTool({
  slug: "time-zones",
  ref: "CAL-05",
  name: "Time zone converter",
  description: "Convert times and find shared working hours",
  category: "calculate",
  aliases: ["timezone", "world clock", "meeting planner", "working hours overlap", "daylight saving", "utc"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "when",
      kind: "text",
      label: "Date and time",
      placeholder: "2027-01-15 15:00, 3pm or now",
      sample: "2027-01-15 15:00",
      field: "text",
    },
    {
      id: "zones",
      kind: "text",
      label: "Places",
      placeholder: "One city or zone on each line. The time is read in the first.",
      sample: "London\nNew York\nAsia/Kolkata\nTokyo",
      format: "plain",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Work out",
      default: "convert",
      choices: [
        { value: "convert", label: "Convert" },
        { value: "overlap", label: "Shared hours" },
      ],
    },
    {
      id: "from",
      type: "text",
      label: "Time is in",
      default: "",
      placeholder: "The first place listed",
      suggest: "time-zones",
    },
    { id: "start", type: "range", label: "Work starts at", default: 9, min: 0, max: 23, unit: "h", when: only("overlap") },
    { id: "end", type: "range", label: "Work ends at", default: 17, min: 0, max: 24, unit: "h", when: only("overlap") },
  ],
});
