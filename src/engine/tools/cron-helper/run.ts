import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";
import { isTimeZone, localTimeZone, wallTime } from "../../core/dates";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORTCUTS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

interface Field {
  values: number[];
  /** Starts with "*", which matters for how the two day fields combine. */
  any: boolean;
}

function field(text: string, low: number, high: number, names: string[] = []): Field {
  const bad = () =>
    new ToolError("invalid_input", `“${text}” does not fit this part of the schedule.`, {
      fix: `Use numbers from ${low} to ${high}, with * , - and /.`,
    });
  const number = (word: string) => {
    const named = names.findIndex((name) => name.slice(0, 3).toLowerCase() === word.toLowerCase());
    const n = named >= 0 ? named + low : /^\d+$/.test(word) ? Number(word) : NaN;
    if (!(n >= low && n <= high)) throw bad();
    return n;
  };
  const values = new Set<number>();
  for (const part of text.split(",")) {
    const [range, step, extra] = part.split("/");
    const by = step === undefined ? 1 : Number(step);
    if (extra !== undefined || !Number.isInteger(by) || by < 1) throw bad();
    const [from, to, more] = range.split("-");
    if (more !== undefined) throw bad();
    const start = range === "*" ? low : number(from);
    const end = range === "*" ? high : to !== undefined ? number(to) : step !== undefined ? high : start;
    if (end < start) throw bad();
    for (let n = start; n <= end; n += by) values.add(n);
  }
  return { values: [...values].sort((a, b) => a - b), any: text.startsWith("*") };
}

const two = (n: number) => String(n).padStart(2, "0");
const list = (words: string[]) => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
/** "Monday to Friday" for a run of three or more. */
const named = (values: number[], name: (n: number) => string) =>
  values.length > 2 && values.at(-1)! - values[0] === values.length - 1 ? `${name(values[0])} to ${name(values.at(-1)!)}` : list(values.map(name));

export const run: RunTool = (inputs, options) => {
  const typed = String(inputs.cron ?? "").trim();
  const parts = (SHORTCUTS[typed.toLowerCase()] ?? typed).split(/\s+/);
  if (parts.length !== 5)
    throw new ToolError("invalid_input", "A schedule has five parts.", { fix: "Write minute, hour, day, month and weekday, such as 30 9 * * 1-5." });
  const minutes = field(parts[0], 0, 59);
  const hours = field(parts[1], 0, 23);
  const dates = field(parts[2], 1, 31);
  const months = field(parts[3], 1, 12, MONTHS);
  const weekdays = field(parts[4], 0, 7, DAYS);
  // 7 is also Sunday.
  const week = [...new Set(weekdays.values.map((d) => d % 7))].sort((a, b) => a - b);

  const zone = String(options.zone).trim() || localTimeZone();
  if (!isTimeZone(zone)) throw new ToolError("invalid_input", `“${zone}” is not a time zone.`, { fix: "Write it like Europe/Paris." });

  // The count starts again each hour, so only a step that divides 60 is even: */45 runs at 0 and 45.
  const step = Number(/^\*\/(\d+)$/.exec(parts[0])?.[1] ?? 0);
  const everyStep = step > 1 && step < 60 && 60 % step === 0 ? step : 0;
  const minute = minutes.values.length === 60 ? "Every minute" : everyStep ? `Every ${everyStep} minutes` : `At minute ${list(minutes.values.map(String))}`;
  let when: string;
  if (minutes.values.length === 1 && hours.values.length <= 6 && !hours.any)
    when = `At ${list(hours.values.map((h) => `${two(h)}:${two(minutes.values[0])}`))}`;
  else if (parts[1] === "*") when = `${minute} of every hour`;
  else when = `${minute}, during the ${hours.values.length === 1 ? "hour" : "hours"} ${named(hours.values, (h) => `${two(h)}:00`)}`;
  const byDate = dates.any && dates.values.length === 31 ? "" : `on day ${list(dates.values.map(String))} of the month`;
  const byWeek = weekdays.any && week.length === 7 ? "" : `on ${named(week, (d) => DAYS[d])}`;
  const either = !dates.any && !weekdays.any;
  const days = [byDate, byWeek].filter(Boolean).join(either ? " or " : ", ");
  const month = months.values.length === 12 ? "" : `in ${named(months.values, (m) => MONTHS[m - 1])}`;
  const words = [when, days || "every day", month].filter(Boolean).join(", ");

  // Walks the calendar as the clock in the zone shows it. A time that a clock change skips still appears once.
  const now = wallTime(Date.now(), zone);
  const start = Date.UTC(now.year, now.month - 1, now.day, now.hour, now.minute);
  const runs: number[] = [];
  const format = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
  for (let day = Date.UTC(now.year, now.month - 1, now.day); runs.length < 10 && day < start + 45 * 366 * 86_400_000; day += 86_400_000) {
    const date = new Date(day);
    if (!months.values.includes(date.getUTCMonth() + 1)) continue;
    const inDates = dates.values.includes(date.getUTCDate());
    const inWeek = week.includes(date.getUTCDay());
    // With both day fields set, either one is enough.
    if (either ? !inDates && !inWeek : !inDates || !inWeek) continue;
    for (const h of hours.values)
      for (const m of minutes.values) {
        const at = day + (h * 60 + m) * 60_000;
        if (at > start && runs.length < 10) runs.push(at);
      }
  }
  if (!runs.length) throw new ToolError("invalid_input", "This schedule never runs.", { fix: "Check the day and month, such as 30 February." });
  return recordOutput([["Meaning", words], ...runs.map((at, i): [string, string] => [`Run ${i + 1}`, format.format(at)])], [zone]);
};
