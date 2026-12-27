import { ToolError, type RunTool } from "../../core/contract";
import { fromWallTime, isoInZone, isTimeZone, localTimeZone, longDate, offsetText, relativeTime, wallTime, zoneOffset } from "../../core/dates";
import { count, recordOutput, textOutput } from "../../core/text";

/** Decimal places between each unit and milliseconds. */
const PLACES: Record<string, number> = { s: 3, ms: 0, us: -3, ns: -6 };
const UNIT_NAMES: Record<string, string> = {
  s: "Read as seconds",
  ms: "Read as milliseconds",
  us: "Read as microseconds",
  ns: "Read as nanoseconds",
};
const DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|UTC|[+-]\d{2}(?::?\d{2})?)?$/i;
/** Text that says which zone it is in. */
const ZONED = /(?:Z|UTC|GMT|[+-]\d{2}:?\d{2})(?:\s*\(.*\))?$/i;

/** Zones that old email dates name. Other names, such as IST, mean several places. */
const EMAIL_ZONES: Record<string, string> = {
  EST: "-0500",
  EDT: "-0400",
  CST: "-0600",
  CDT: "-0500",
  MST: "-0700",
  MDT: "-0600",
  PST: "-0800",
  PDT: "-0700",
};

/** Whole milliseconds, worked out on the digits because a long number does not fit a float. */
function milliseconds(digits: string, unit: string): number {
  const [whole, part = ""] = digits.replace(/^[+-]/, "").split(".");
  const drop = part.length - PLACES[unit];
  const value = BigInt(whole + part);
  if (drop <= 0) return Number(value * 10n ** BigInt(-drop)) * (digits.startsWith("-") ? -1 : 1);
  const size = 10n ** BigInt(drop);
  return digits.startsWith("-") ? -Number((value + size - 1n) / size) : Number(value / size);
}

/** Browsers read "30 Feb" as 2 March. The day that was read must be in the text. */
function sameDay(text: string): boolean {
  const day = new Date(Date.parse(`${text} UTC`)).getUTCDate();
  return (text.replace(/\d+:[\d:.]+/g, "").match(/\d+/g) ?? []).some((number) => Number(number) === day);
}

/** Seconds have 10 digits today, and each finer unit has 3 more. */
const unitOf = (number: number) => (number < 1e11 ? "s" : number < 1e14 ? "ms" : number < 1e17 ? "us" : "ns");

function read(text: string, zone: string, unit: string): { time: number; fact: string } {
  if (/^now$/i.test(text)) return { time: Date.now(), fact: "Now" };
  const digits = text.replace(/[\s,_]/g, "");
  if (/^[+-]?\d+(\.\d+)?$/.test(digits)) {
    const number = Number(digits);
    const used = unit === "auto" ? unitOf(Math.abs(number)) : unit;
    return { time: milliseconds(digits, used), fact: UNIT_NAMES[used] };
  }
  const match = DATE.exec(text);
  if (match) {
    const [year, month, day, hour, minute, second] = match.slice(1, 7).map((part) => Number(part ?? 0));
    const fraction = Math.floor(Number(`0.${match[7] ?? 0}`) * 1000);
    const offset = match[8];
    const wall = { year, month, day, hour, minute, second };
    if (!offset) {
      const time = fromWallTime(wall, zone);
      const skipped = !Number.isNaN(time) && wallTime(time, zone).minute + wallTime(time, zone).hour * 60 !== minute + hour * 60;
      return { time: time + fraction, fact: skipped ? `Clocks in ${zone} skip this time, so it moved forward` : `Read in ${zone}` };
    }
    const [, sign, hours, minutes] = /([+-])(\d{2}):?(\d{2})?/.exec(offset) ?? [];
    const ahead = hours ? (Number(hours) * 60 + Number(minutes ?? 0)) * 60_000 * (sign === "-" ? -1 : 1) : 0;
    return { time: fromWallTime(wall, "UTC") - ahead + fraction, fact: hours ? `Read at ${offset}` : "Read as UTC" };
  }
  const zoned = text.replace(/\b([ECMP][SD]T)$/, (name) => EMAIL_ZONES[name]);
  if (ZONED.test(zoned)) return { time: sameDay(zoned.replace(ZONED, "").trim()) ? Date.parse(zoned) : NaN, fact: "Read with its own zone" };
  // Other ways to write a date, such as "24 Dec 2026 18:30". The parts are read first, and then put in the chosen zone.
  const parts = Date.parse(`${text} UTC`);
  return {
    time: sameDay(text) ? fromWallTime(wallTime(parts, "UTC"), zone) : NaN,
    fact: `Read ${/^\d{1,2}[/.-]\d{1,2}[/.-]\d/.test(text) ? "as month/day/year " : ""}in ${zone}`,
  };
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
