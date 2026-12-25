import { defineTool, type Option } from "../../core/contract";

const ALERTS = [
  { value: "none", label: "None" },
  { value: "0", label: "At the start" },
  { value: "5", label: "5 minutes before" },
  { value: "15", label: "15 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "1440", label: "1 day before" },
  { value: "10080", label: "1 week before" },
];
const repeats: Option["when"] = { option: "repeat", is: ["daily", "weekly", "weekdays", "monthly", "yearly"] };

export default defineTool({
  slug: "calendar-file",
  ref: "DAY-13",
  name: "Calendar file maker",
  description: "Make an .ics event with repeats and reminders",
  category: "everyday",
  aliases: ["ics", "ical", "calendar invite", "event file", "add to calendar"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "title", kind: "text", label: "Title", placeholder: "What it is", sample: "Open workshop", field: "text" },
    { id: "start", kind: "text", label: "Starts", placeholder: "", sample: "2027-01-16T10:00", field: "datetime-local" },
    { id: "end", kind: "text", label: "Ends", placeholder: "", sample: "2027-01-16T13:00", field: "datetime-local", optional: true },
    { id: "place", kind: "text", label: "Place", placeholder: "", sample: "12 Example Road", field: "text", optional: true },
    {
      id: "details",
      kind: "text",
      label: "Details",
      placeholder: "Anything people should know",
      sample: "Bring an apron.",
      format: "wrap",
      optional: true,
    },
  ],
  options: [
    { id: "allDay", type: "switch", label: "All day", default: false, hint: "Only the dates are used" },
    {
      id: "zone",
      type: "text",
      label: "Time zone",
      default: "",
      placeholder: "Europe/London",
      suggest: "time-zones",
      hint: "Empty keeps the clock time anywhere",
    },
    {
      id: "repeat",
      type: "choice",
      label: "Repeats",
      default: "none",
      choices: [
        { value: "none", label: "No" },
        { value: "daily", label: "Daily" },
        { value: "weekdays", label: "Every weekday" },
        { value: "weekly", label: "Weekly" },
        { value: "monthly", label: "Monthly" },
        { value: "yearly", label: "Yearly" },
      ],
    },
    { id: "every", type: "range", label: "Every", default: 1, min: 1, max: 52, typed: true, hint: "2 means every other one", when: repeats },
    { id: "times", type: "text", label: "Ends after (times)", default: "", placeholder: "Never", when: repeats },
    { id: "until", type: "text", label: "Or on date", default: "", placeholder: "2027-12-31", when: repeats },
    { id: "alert", type: "choice", label: "Alert", default: "15", choices: ALERTS },
    { id: "alert2", type: "choice", label: "Second alert", default: "none", choices: ALERTS, advanced: true },
  ],
});
