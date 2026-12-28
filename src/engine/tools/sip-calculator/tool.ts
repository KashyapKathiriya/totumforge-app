import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "sip-calculator",
  ref: "CAL-29",
  name: "SIP calculator",
  description: "What a monthly investment could grow to",
  category: "calculate",
  aliases: ["mutual fund", "monthly investment", "step up sip", "returns calculator"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    { id: "monthly", type: "text", label: "Monthly investment", default: "5000" },
    { id: "rate", type: "text", label: "Expected yearly return %", default: "12" },
    { id: "years", type: "text", label: "Years", default: "10" },
    { id: "step", type: "text", label: "Raise it each year by %", default: "0" },
  ],
});
