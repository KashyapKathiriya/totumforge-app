import type { Output, Sample } from "../../core/contract";

const row = (label: string, value: string) => (output: Output) => {
  const found = output.kind === "record" && output.rows.find((row) => row.label === label)?.value;
  if (found !== value) throw new Error(`Expected ${label} to be ${value}, got ${JSON.stringify(output)}`);
};
const iso = (name: string, text: string, value: string, zone = "Asia/Kolkata", unit = "auto"): Sample => ({
  name,
  inputs: { text },
  options: { zone, unit },
  expect: row("ISO 8601", value),
});

const samples: Sample[] = [
  iso("reads seconds", "1798134600", "2026-12-24T23:20:00+05:30"),
  iso("reads milliseconds", "1798134600123", "2026-12-24T23:20:00.123+05:30"),
  iso("reads nanoseconds", "1798134600123456789", "2026-12-24T23:20:00.123+05:30"),
  iso("takes the unit as given", "1000", "1970-01-01T00:00:01+00:00", "UTC", "ms"),
  iso("reads times before 1970", "-1", "1969-12-31T23:59:59+00:00", "UTC"),
  iso("reads a date in the chosen zone", "2026-07-01 12:00", "2026-07-01T12:00:00-04:00", "America/New_York"),
  iso("keeps the zone in the date", "2026-12-24T18:30:00Z", "2026-12-25T00:00:00+05:30"),
  iso("reads an offset", "2026-12-24T18:30:00-0800", "2026-12-25T08:00:00+05:30"),
  iso("reads an email date", "Thu, 24 Dec 2026 17:50:00 GMT", "2026-12-24T23:20:00+05:30"),
  iso("reads words", "24 Dec 2026 18:30", "2026-12-24T18:30:00+01:00", "Europe/Berlin"),
  { name: "names the ISO week", inputs: { text: "2027-01-01" }, options: { zone: "UTC" }, expect: row("ISO week", "2026-W53") },
  {
    name: "makes seconds from a date",
    inputs: { text: "2026-12-24 23:20" },
    options: { zone: "Asia/Kolkata" },
    expect: row("Unix seconds", "1798134600"),
  },
  {
    name: "makes a list",
    inputs: { text: "0\n\n86400" },
    options: { zone: "UTC" },
    expect: "1970-01-01T00:00:00+00:00\n\n1970-01-02T00:00:00+00:00",
  },
  { name: "rejects a day that does not exist", inputs: { text: "2026-02-30" }, error: "invalid_input" },
  { name: "rejects other text", inputs: { text: "tomorrow" }, error: "invalid_input" },
  { name: "rejects a number out of range", inputs: { text: "9".repeat(40) }, error: "invalid_input" },
  { name: "rejects an unknown zone", inputs: { text: "0" }, options: { zone: "Mars/Base" }, error: "invalid_input" },
];
export default samples;
