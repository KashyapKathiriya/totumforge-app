import { ToolError } from "../../core/contract";
import { fromWallTime, wallTime, zoneOffset, type WallTime } from "../../core/dates";

/** The pieces of an iCalendar file (RFC 5545). */

const two = (n: number) => String(n).padStart(2, "0");
export const dayText = ({ year, month, day }: WallTime) => `${String(year).padStart(4, "0")}${two(month)}${two(day)}`;
export const clockText = (wall: WallTime) => `${dayText(wall)}T${two(wall.hour)}${two(wall.minute)}${two(wall.second)}`;
export const utcText = (time: number) => `${clockText(wallTime(time, "UTC"))}Z`;

export const escapeText = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n?|\n/g, "\\n");

/** No line may be longer than 75 bytes. The rest goes on lines that start with a space. */
export function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let size = 0;
  for (const letter of line) {
    const bytes = encoder.encode(letter).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += letter;
    size += bytes;
  }
  return out;
}

/** "2027-01-16T10:00", or a date alone, read as a clock on the wall. */
export function readTime(text: string, what: string): WallTime {
  const match = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(text.trim());
  const fail = () => new ToolError("invalid_input", `${what} "${text}" is not a date and time.`, { fix: "Write it as 2027-01-16T10:00." });
  if (!match) throw fail();
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => Number(part ?? 0));
  const wall = { year, month, day, hour, minute, second };
  if (year < 1900 || year > 2200 || Number.isNaN(fromWallTime(wall, "UTC"))) throw fail();
  return wall;
}

const offset = (ms: number) => {
  const minutes = Math.round(Math.abs(ms) / 60_000);
  return `${ms < 0 ? "-" : "+"}${two(Math.floor(minutes / 60))}${two(minutes % 60)}`;
};

/** When the clocks of a zone change, between two years. Each change is found to the minute. */
export function zoneChanges(zone: string, from: number, to: number) {
  const changes: { at: number; before: number; after: number }[] = [];
  const DAY = 86_400_000;
  let time = Date.UTC(from, 0, 1);
  let before = zoneOffset(time, zone);
  const end = Date.UTC(to + 1, 0, 1);
  while (time < end) {
    const next = time + DAY;
    const after = zoneOffset(next, zone);
    if (after !== before) {
      let low = time;
      let high = next;
      while (high - low > 60_000) {
        const middle = Math.floor((low + high) / 120_000) * 60_000;
        if (zoneOffset(middle, zone) === before) low = middle;
        else high = middle;
      }
      changes.push({ at: high, before, after });
      before = after;
    }
    time = next;
  }
  return changes;
}

/** The rules of a time zone, written out change by change for the years the event covers. */
export function vtimezone(zone: string, from: number, to: number): string[] {
  const changes = zoneChanges(zone, from - 1, to);
  const block = (kind: string, start: string, fromOffset: number, toOffset: number) => [
    `BEGIN:${kind}`,
    `DTSTART:${start}`,
    `TZOFFSETFROM:${offset(fromOffset)}`,
    `TZOFFSETTO:${offset(toOffset)}`,
    `END:${kind}`,
  ];
  const first = changes[0]?.before ?? zoneOffset(Date.UTC(from, 0, 1), zone);
  return [
    "BEGIN:VTIMEZONE",
    `TZID:${zone}`,
    ...block("STANDARD", `${from - 1}0101T000000`, first, first),
    // A change starts at the time that the old clock showed.
    ...changes.flatMap(({ at, before, after }) =>
      block(after > before ? "DAYLIGHT" : "STANDARD", clockText(wallTime(at + before, "UTC")), before, after),
    ),
    "END:VTIMEZONE",
  ];
}
