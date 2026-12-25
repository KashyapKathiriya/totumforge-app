import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "cron-helper",
  ref: "DEV-23",
  name: "Cron helper",
  description: "Read a cron schedule in words and see the next runs",
  category: "developer",
  aliases: ["crontab", "cron expression", "schedule", "next run"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "cron", kind: "text", label: "Schedule", placeholder: "*/15 9-17 * * 1-5", sample: "*/15 9-17 * * 1-5", field: "text" }],
  options: [{ id: "zone", type: "text", label: "Time zone", default: "", suggest: "time-zones", placeholder: "Yours, or Asia/Kolkata" }],
});
