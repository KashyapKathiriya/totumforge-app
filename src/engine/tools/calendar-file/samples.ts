import type { Output, Sample } from "../../core/contract";

const base = {
  title: "Open workshop",
  start: "2027-01-16T10:00",
  end: "2027-01-16T13:00",
  place: "12 Example Road, Pune",
  details: "Bring an apron.",
};
const has =
  (...parts: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const text = await output.file.blob.text();
    for (const part of parts) if (!text.includes(part)) throw new Error(`No ${part} in\n${text}`);
  };

const samples: Sample[] = [
  { name: "one event", inputs: base, expect: has("DTSTART:20270116T100000\r\n", "LOCATION:12 Example Road\\, Pune", "TRIGGER:-PT15M") },
  { name: "a zone turns one event into UTC", inputs: base, options: { zone: "Asia/Kolkata" }, expect: has("DTSTART:20270116T043000Z") },
  {
    name: "a series keeps its zone and its summer time",
    inputs: base,
    options: { zone: "Europe/London", repeat: "weekly", times: "10" },
    expect: has(
      "TZID:Europe/London",
      "DTSTART;TZID=Europe/London:20270116T100000",
      "DTSTART:20270328T010000\r\nTZOFFSETFROM:+0000\r\nTZOFFSETTO:+0100",
      "RRULE:FREQ=WEEKLY;COUNT=10",
    ),
  },
  {
    name: "whole days end the next morning",
    inputs: { ...base, end: "2027-01-17T10:00" },
    options: { allDay: true, repeat: "yearly", until: "2030-01-16", alert: "1440" },
    expect: has("DTSTART;VALUE=DATE:20270116", "DTEND;VALUE=DATE:20270118", "UNTIL=20300116", "TRIGGER:-P1D"),
  },
  {
    name: "folds long lines",
    inputs: { ...base, details: "é".repeat(200) },
    expect: async (output) => {
      if (output.kind !== "file") throw new Error("Expected a file");
      const long = (await output.file.blob.text()).split("\r\n").find((line) => new TextEncoder().encode(line).length > 75);
      if (long) throw new Error(long);
    },
  },
  { name: "needs a title", inputs: { ...base, title: "" }, error: "invalid_input" },
  { name: "rejects an end before the start", inputs: { ...base, end: "2027-01-16T09:00" }, error: "invalid_input" },
  { name: "rejects an unknown zone", inputs: base, options: { zone: "Mars/Base" }, error: "invalid_input" },
  { name: "weekdays cannot start on Saturday", inputs: base, options: { repeat: "weekdays" }, error: "invalid_input" },
  {
    name: "an end inside a skipped hour follows real time",
    inputs: { title: "t", start: "2027-03-28T01:30", end: "" },
    options: { zone: "Europe/London" },
    expect: has("DTSTART:20270328T013000Z", "DTEND:20270328T023000Z"),
  },
  { name: "a clock change leaves no time", inputs: { title: "t", start: "2027-03-28T01:00", end: "2027-03-28T02:00" }, options: { zone: "Europe/London" }, error: "invalid_input" },
];
export default samples;
