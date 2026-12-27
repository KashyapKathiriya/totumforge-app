import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (when: string, zones: string, values: string[], options: OptionValues = {}, fact = ""): Sample => ({
  name: `${when} ${zones.replace(/\n/g, " ")}`.slice(0, 60),
  inputs: { when, zones },
  options,
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    const found = output.rows.map((row) => row.value);
    if (found.join("|") !== values.join("|")) throw new Error(found.join("|"));
    if (fact && !output.facts.join("|").includes(fact)) throw new Error(output.facts.join("|"));
  },
});

const samples: Sample[] = [
  gives("2026-12-25 15:00", "London\nNew York\nTokyo", ["Fri, 25 Dec 2026, 15:00", "Fri, 25 Dec 2026, 10:00", "Sat, 26 Dec 2026, 00:00"]),
  gives("2027-07-01 9am", "Asia/Kolkata, Europe/Berlin", ["Thu, 1 Jul 2027, 09:00", "Thu, 1 Jul 2027, 05:30"]),
  gives("2027-03-14 02:30", "New York\nUTC", ["Sun, 14 Mar 2027, 03:30", "Sun, 14 Mar 2027, 07:30"], {}, "skip"),
  gives("2027-10-31 01:30", "London\nUTC", ["Sun, 31 Oct 2027, 01:30", "Sun, 31 Oct 2027, 00:30"], {}, "twice"),
  gives("2027-11-07 01:30", "New York\nUTC", ["Sun, 7 Nov 2027, 01:30", "Sun, 7 Nov 2027, 05:30"], {}, "twice"),
  gives("2027-01-04", "London\nBerlin", ["09:00–16:00", "10:00–17:00"], { mode: "overlap" }, "7 h shared by all"),
  gives("2027-01-04", "New York\nTokyo", ["09:00–17:00", "00:00–03:00, 19:00–00:00"], { mode: "overlap" }, "No working hours"),
  { name: "unknown city", inputs: { when: "now", zones: "Atlantis" }, error: "invalid_input" },
  { name: "bad time", inputs: { when: "soon", zones: "London" }, error: "invalid_input" },
  { name: "no zones", inputs: { when: "now", zones: " " }, error: "invalid_input" },
  { name: "bad date", inputs: { when: "2027-02-30 10:00", zones: "London" }, error: "invalid_input" },
  {
    name: "two days apart",
    inputs: { when: "2026-12-27 23:30", zones: "Pacific/Niue\nPacific/Kiritimati" },
    expect: (output) => {
      if (output.kind !== "record" || !output.rows[1].note?.includes("2 days later")) throw new Error(JSON.stringify(output));
    },
  },
];
export default samples;
