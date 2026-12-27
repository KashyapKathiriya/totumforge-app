import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";
import { localTimeZone, wallTime } from "../../core/dates";

const DAY = 86_400_000;
const long = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Midnight UTC, so that every day is equally long. Months are from 1 and may overflow. */
const day = (year: number, month: number, date: number) => new Date(0).setUTCFullYear(year, month - 1, date);
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

function read(value: unknown): number {
  const text = String(value ?? "").trim();
  if (/^today$/i.test(text)) {
    const now = wallTime(Date.now(), localTimeZone());
    return day(now.year, now.month, now.day);
  }
  const [, y, m, d] = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text) ?? [];
  const time = day(Number(y), Number(m), Number(d));
  if (!y || new Date(time).getUTCDate() !== Number(d) || new Date(time).getUTCMonth() !== Number(m) - 1)
    throw new ToolError("invalid_input", `“${text}” is not a date.`, { fix: "Write it as 2026-12-25, or type today." });
  return time;
}

/** Keeps the day of the month, or takes the last one when the month is shorter. */
function addMonths(time: number, months: number) {
  const date = new Date(time);
  const [y, m] = [date.getUTCFullYear(), date.getUTCMonth() + 1 + months];
  const last = new Date(day(y, m + 1, 0)).getUTCDate();
  return day(y, m, Math.min(date.getUTCDate(), last));
}

/** Weekdays from the first date up to, not including, the second. */
function workdays(from: number, to: number) {
  const days = Math.round((to - from) / DAY);
  let total = Math.floor(days / 7) * 5;
  for (let i = 0; i < days % 7; i++) if (![0, 6].includes(new Date(from + i * DAY).getUTCDay())) total++;
  return total;
}

function isoWeek(time: number) {
  const thursday = time + (3 - ((new Date(time).getUTCDay() + 6) % 7)) * DAY;
  const year = new Date(thursday).getUTCFullYear();
  return `${year}-W${String(Math.floor((thursday - day(year, 1, 1)) / DAY / 7) + 1).padStart(2, "0")}`;
}

/** Whole years, months and days. */
function span(from: number, to: number) {
  let months = (new Date(to).getUTCFullYear() - new Date(from).getUTCFullYear()) * 12 + new Date(to).getUTCMonth() - new Date(from).getUTCMonth();
  if (addMonths(from, months) > to) months--;
  const days = Math.round((to - addMonths(from, months)) / DAY);
  return (
    [
      [Math.floor(months / 12), "year"],
      [months % 12, "month"],
      [days, "day"],
    ] as const
  )
    .filter(([n]) => n)
    .map(([n, unit]) => count(n, unit))
    .join(", ");
}

function add(from: number, text: string) {
  const parts = [...text.toLowerCase().matchAll(/([+-]?\s*\d+)\s*(years?|months?|weeks?|days?|y|m|w|d)\b/g)];
  const left = text
    .toLowerCase()
    .replace(/([+-]?\s*\d+)\s*(years?|months?|weeks?|days?|y|m|w|d)\b/g, "")
    .replace(/\band\b|[,+\s]/g, "");
  if (!parts.length || left)
    throw new ToolError("invalid_input", `“${text.trim()}” is not an amount of time.`, { fix: "Write it like 3 weeks 2 days, or -1 month." });
  let months = 0;
  let days = 0;
  // "-1 month 2 days" takes both away.
  let sign = 1;
  for (const [, amount, unit] of parts) {
    const written = amount.replace(/\s/g, "");
    if (/^[+-]/.test(written)) sign = written[0] === "-" ? -1 : 1;
    const n = sign * Math.abs(Number(written));
    if (unit.startsWith("y")) months += n * 12;
    else if (unit.startsWith("m")) months += n;
    else days += unit.startsWith("w") ? n * 7 : n;
  }
  const result = addMonths(from, months) + days * DAY;
  if (!(result < 2.5e14 && result >= day(1, 1, 1))) throw new ToolError("too_large", "That is too far from today to show.", { fix: "Add a smaller amount." });
  return result;
}

export const run: RunTool = (inputs, options) => {
  const from = read(inputs.from);
  if (options.mode === "add") {
    const result = add(from, String(inputs.amount ?? ""));
    return recordOutput(
      [
        ["Result", long.format(result)],
        ["Date", iso(result)],
        ["ISO week", isoWeek(result)],
      ],
      [`From ${long.format(from)}`],
    );
  }
  const to = read(inputs.to);
  const [first, last] = from <= to ? [from, to] : [to, from];
  const days = Math.round((last - first) / DAY);
  const rows: [string, string][] = [
    ["Days", days.toLocaleString("en")],
    ["Calendar time", span(first, last) || "The same day"],
    ["Weeks", `${count(Math.floor(days / 7), "week")}, ${count(days % 7, "day")}`],
    ["Weekdays", workdays(first, last).toLocaleString("en")],
    ["First date", `${long.format(first)}, week ${isoWeek(first)}`],
    ["Last date", `${long.format(last)}, week ${isoWeek(last)}`],
  ];
  return recordOutput(rows, ["The last day is not counted", ...(from > to ? ["The second date is earlier"] : [])]);
};
