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
  iso("keeps every digit of nanoseconds", "1700000000123999999", "2023-11-14T22:13:20.123+00:00", "UTC"),
  iso("keeps milliseconds after a point", "1700000000.123", "2023-11-14T22:13:20.123+00:00", "UTC"),
  iso("reads fractions before 1970", "-1.5", "1969-12-31T23:59:58.500+00:00", "UTC"),
  iso("reads an American email zone", "Thu, 24 Dec 2026 18:30:00 EST", "2026-12-24T23:30:00+00:00", "UTC"),
  iso("reads a date as JavaScript writes it", "Thu Dec 24 2026 18:30:00 GMT+0530 (India Standard Time)", "2026-12-24T13:00:00+00:00", "UTC"),
  { name: "rejects 30 February in words", inputs: { text: "30 Feb 2026 02:00" }, error: "invalid_input" },
  { name: "rejects 30 February with a zone", inputs: { text: "30 Feb 2026 GMT" }, error: "invalid_input" },
  {
    name: "says how it reads slashes",
    inputs: { text: "03/04/2026" },
    options: { zone: "UTC" },
    expect: (output) => {
      if (output.kind !== "record" || !output.facts[0].includes("month/day/year")) throw new Error(JSON.stringify(output));
    },
  },
  iso("reads an offset in hours, as databases write it", "2026-12-24 18:30:00+05", "2026-12-24T13:30:00+00:00", "UTC"),
  {
    name: "says when clocks skip a time",
    inputs: { text: "2026-03-08 02:30" },
    options: { zone: "America/New_York" },
    expect: (output) => {
      if (output.kind !== "record" || !output.facts[0].includes("skip this time")) throw new Error(JSON.stringify(output));
    },
  },
];
export default samples;
