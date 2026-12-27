import type { Output, Sample } from "../../core/contract";

const reads = (cron: string, meaning: string, first?: RegExp): Sample => ({
  name: cron,
  inputs: { cron },
  options: { zone: "UTC" },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    if (output.rows[0].value !== meaning) throw new Error(output.rows[0].value);
    if (first && !first.test(output.rows[1].value)) throw new Error(output.rows[1].value);
    if (output.rows.length !== 11) throw new Error(`${output.rows.length} rows`);
  },
});
const fails = (cron: string): Sample => ({ name: cron, inputs: { cron }, error: "invalid_input" });

const samples: Sample[] = [
  reads("*/15 9-17 * * 1-5", "Every 15 minutes, during the hours 09:00 to 17:00, on Monday to Friday"),
  reads("30 9 * * *", "At 09:30, every day", /09:30$/),
  reads("@monthly", "At 00:00, on day 1 of the month", /, 1 /),
  reads("0 12 13 * fri", "At 12:00, on day 13 of the month or on Friday"),
  reads("0 0 29 2 *", "At 00:00, on day 29 of the month, in February", /29 Feb/),
  reads("* * * * 7", "Every minute of every hour, on Sunday", /^Sun/),
  fails("0 0 30 2 *"),
  fails("61 * * * *"),
  fails("* * *"),
  fails("5-1 * * * *"),
  reads("*/45 * * * *", "At minute 0 and 45 of every hour, every day"),
  reads("0-59 * * * *", "Every minute of every hour, every day"),
];
export default samples;
