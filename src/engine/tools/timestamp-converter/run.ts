import { ToolError, type RunTool } from "../../core/contract";
import { fromWallTime, isoInZone, isTimeZone, localTimeZone, longDate, offsetText, relativeTime, wallTime, zoneOffset } from "../../core/dates";
import { count, recordOutput, textOutput } from "../../core/text";

/** How many of each unit make one millisecond. */
const PER_MILLISECOND: Record<string, number> = { s: 1 / 1000, ms: 1, us: 1000, ns: 1_000_000 };
const UNIT_NAMES: Record<string, string> = {
  s: "Read as seconds",
  ms: "Read as milliseconds",
  us: "Read as microseconds",
  ns: "Read as nanoseconds",
};
const DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|UTC|[+-]\d{2}:?\d{2})?$/i;
/** Text that says which zone it is in. */
const ZONED = /(?:Z|UTC|GMT|[+-]\d{2}:?\d{2})(?:\s*\(.*\))?$/i;

/** Seconds have 10 digits today, and each finer unit has 3 more. */
const unitOf = (number: number) => (number < 1e11 ? "s" : number < 1e14 ? "ms" : number < 1e17 ? "us" : "ns");

function read(text: string, zone: string, unit: string): { time: number; fact: string } {
  if (/^now$/i.test(text)) return { time: Date.now(), fact: "Now" };
  const digits = text.replace(/[\s,_]/g, "");
  if (/^[+-]?\d+(\.\d+)?$/.test(digits)) {
    const number = Number(digits);
    const used = unit === "auto" ? unitOf(Math.abs(number)) : unit;
    return { time: Math.floor(number / PER_MILLISECOND[used]), fact: UNIT_NAMES[used] };
  }
  const match = DATE.exec(text);
  if (match) {
    const [year, month, day, hour, minute, second] = match.slice(1, 7).map((part) => Number(part ?? 0));
    const fraction = Math.floor(Number(`0.${match[7] ?? 0}`) * 1000);
    const offset = match[8];
    const wall = { year, month, day, hour, minute, second };
    if (!offset) return { time: fromWallTime(wall, zone) + fraction, fact: `Read in ${zone}` };
    const [, sign, hours, minutes] = /([+-])(\d{2}):?(\d{2})/.exec(offset) ?? [];
    const ahead = hours ? (Number(hours) * 60 + Number(minutes)) * 60_000 * (sign === "-" ? -1 : 1) : 0;
    return { time: fromWallTime(wall, "UTC") - ahead + fraction, fact: hours ? `Read at ${offset}` : "Read as UTC" };
  }
  if (ZONED.test(text)) return { time: Date.parse(text), fact: "Read with its own zone" };
  // Other ways to write a date, such as "24 Dec 2026 18:30". The parts are read first, and then put in the chosen zone.
  const parts = Date.parse(`${text} UTC`);
  return { time: /\d/.test(text) && !Number.isNaN(parts) ? fromWallTime(wallTime(parts, "UTC"), zone) : NaN, fact: `Read in ${zone}` };
}

/** The ISO week belongs to the year that holds its Thursday. */
function isoWeek(time: number, zone: string): string {
  const { year, month, day } = wallTime(time, zone);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const week = Math.ceil(((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export const run: RunTool = (inputs, options) => {
  const zone = String(options.zone).trim() || localTimeZone();
  if (!isTimeZone(zone))
    throw new ToolError("invalid_input", `“${zone}” is not a time zone.`, {
      fix: "Pick one from the list, such as Asia/Kolkata, Europe/Berlin or UTC.",
    });
  const lines = String(inputs.text ?? "").split("\n");
  const times = lines.map((line, i) => {
    if (!line.trim()) return null;
    const found = read(line.trim(), zone, String(options.unit));
    // Dates further away than this do not exist in JavaScript.
    if (!(Math.abs(found.time) <= 8.64e15))
      throw new ToolError("invalid_input", `“${line.trim().slice(0, 60)}” is not a timestamp or a date.`, {
        fix: "Write a number of seconds, or a date like 2026-12-24 18:30.",
        at: { line: i + 1, column: 1 },
      });
    return found;
  });
  const found = times.filter((time) => time !== null);
  if (found.length > 1)
    return textOutput(times.map((time) => (time ? isoInZone(time.time, zone) : "")).join("\n"), [count(found.length, "date"), zone]);
  if (!found.length) return textOutput("", []);

  const [{ time, fact }] = found;
  return recordOutput(
    [
      ["Date", longDate(time, zone)],
      ["From now", relativeTime(time)],
      ["Unix seconds", String(Math.floor(time / 1000))],
      ["Unix milliseconds", String(time)],
      ["ISO 8601", isoInZone(time, zone)],
      ["ISO in UTC", new Date(time).toISOString()],
      ["HTTP and email", new Date(time).toUTCString()],
      ["ISO week", isoWeek(time, zone)],
    ],
    [fact, `${zone}, UTC${offsetText(zoneOffset(time, zone))}`],
  );
};
