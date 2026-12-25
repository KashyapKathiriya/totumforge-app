import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "timestamp-converter",
  ref: "DEV-08",
  name: "Timestamp converter",
  description: "Turn Unix timestamps into dates and back, in any time zone",
  category: "developer",
  aliases: ["unix time", "epoch", "date to timestamp", "iso 8601", "time zone"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Timestamp or date",
      placeholder: "1798134600, 2026-12-24 18:30, or now. One on each line makes a list.",
      sample: "1798134600",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "zone",
      type: "text",
      label: "Time zone",
      default: "",
      placeholder: "Yours, or Asia/Kolkata",
      suggest: "time-zones",
      hint: "Dates without a zone are read in this one too",
    },
    {
      id: "unit",
      type: "choice",
      label: "Numbers are",
      default: "auto",
      choices: [
        { value: "auto", label: "Found by size" },
        { value: "s", label: "Seconds" },
        { value: "ms", label: "Milliseconds" },
        { value: "us", label: "Microseconds" },
        { value: "ns", label: "Nanoseconds" },
      ],
    },
  ],
  commands: [{ name: "time" }, { name: "epoch" }],
});
