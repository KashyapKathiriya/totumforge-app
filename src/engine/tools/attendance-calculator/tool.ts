import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "attendance-calculator",
  ref: "CAL-32",
  name: "Attendance calculator",
  description: "See how many classes you can miss, or must attend",
  category: "calculate",
  aliases: ["75 attendance", "bunk calculator", "classes to attend", "attendance percentage"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "attended", type: "text", label: "Classes attended", default: "42" },
    { id: "held", type: "text", label: "Classes held", default: "50" },
    { id: "target", type: "text", label: "Needed %", default: "75" },
  ],
});
