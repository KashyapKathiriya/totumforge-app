import { ToolError, type RunTool } from "../../core/contract";
import { fromWallTime, isTimeZone, wallTime, type WallTime } from "../../core/dates";
import { safeName } from "../../core/files";
import { count } from "../../core/text";
import { clockText, dayText, escapeText, fold, readTime, utcText, vtimezone } from "./ics";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const later = (wall: WallTime, ms: number) => wallTime(fromWallTime(wall, "UTC") + ms, "UTC");

/** A short stable number for the event, so that importing the same file twice does not double it. */
function hash(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b);
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("");
}

export const run: RunTool = (inputs, options) => {
  const text = (id: string) => String(inputs[id] ?? "").trim();
  const title = text("title");
  if (!title) throw new ToolError("invalid_input", "The event has no title.", { fix: "Type what it is." });
  if (title.length + text("details").length + text("place").length > 20_000)
    throw new ToolError("too_large", "The text is too long for a calendar.", { fix: "Keep it under 20,000 characters." });
  const allDay = Boolean(options.allDay);
  if (!text("start")) throw new ToolError("invalid_input", "The event has no start.", { fix: "Choose a date and time." });
  const startWall = readTime(text("start"), "The start");
  const zone = String(options.zone).trim();
  if (zone && !isTimeZone(zone))
    throw new ToolError("invalid_input", `"${zone}" is not a time zone.`, { fix: "Use a name such as Europe/London, or leave it empty." });

  const day = (wall: WallTime) => ({ ...wall, hour: 0, minute: 0, second: 0 });
  let endWall = text("end") ? readTime(text("end"), "The end") : allDay ? day(startWall) : later(startWall, HOUR);
  const span = fromWallTime(allDay ? day(endWall) : endWall, "UTC") - fromWallTime(allDay ? day(startWall) : startWall, "UTC");
  if (span < 0 || (!allDay && span === 0)) throw new ToolError("invalid_input", "The event ends before it starts.", { fix: "Choose a later end." });
  // In the file, a whole-day event ends on the morning after its last day.
  if (allDay) endWall = later(day(endWall), DAY);

  const repeat = String(options.repeat);
  const rule: string[] = [];
  let lastYear = endWall.year;
  if (repeat !== "none") {
    rule.push(`FREQ=${repeat === "weekdays" ? "WEEKLY;BYDAY=MO,TU,WE,TH,FR" : repeat.toUpperCase()}`);
    const every = Number(options.every);
    if (every > 1) rule.push(`INTERVAL=${every}`);
    const weekday = new Date(fromWallTime(startWall, "UTC")).getUTCDay();
    if (repeat === "weekdays" && (weekday === 0 || weekday === 6))
      throw new ToolError("invalid_input", `The start is a ${WEEKDAYS[weekday] === "SA" ? "Saturday" : "Sunday"}.`, {
        fix: "Start a weekday series on a day from Monday to Friday.",
      });
    const until = String(options.until).trim();
    const times = String(options.times).trim();
    if (until && times) throw new ToolError("invalid_input", "A series ends on a date or after a number of times.", { fix: "Clear one of them." });
    lastYear = Math.min(2200, startWall.year + 20);
    if (times) {
      if (!/^\d{1,4}$/.test(times) || !Number(times))
        throw new ToolError("invalid_input", `"${times}" is not a number of times.`, { fix: "Use a whole number, such as 10." });
      rule.push(`COUNT=${times}`);
    }
    if (until) {
      const last = { ...readTime(until, "The last date"), hour: 23, minute: 59, second: 59 };
      if (fromWallTime(last, "UTC") < fromWallTime(startWall, "UTC"))
        throw new ToolError("invalid_input", "The series ends before it starts.", { fix: "Choose a later last date." });
      lastYear = Math.min(2200, last.year + 1);
      // UNTIL is written the way DTSTART is: a date, a clock time, or UTC when there is a zone.
      rule.push(`UNTIL=${allDay ? dayText(last) : zone ? utcText(fromWallTime(last, zone)) : clockText(last)}`);
    }
  }

  // One event in a zone is written in UTC. A series keeps the zone, so it stays at the same clock time all year.
  const zoned = Boolean(zone) && !allDay && repeat !== "none";
  const stamp = (name: string, wall: WallTime) => {
    if (allDay) return `${name};VALUE=DATE:${dayText(wall)}`;
    if (zoned) return `${name};TZID=${zone}:${clockText(wall)}`;
    if (!zone) return `${name}:${clockText(wall)}`;
    const time = fromWallTime(wall, zone);
    return `${name}:${utcText(time)}`;
  };
  const times = [stamp("DTSTART", startWall), stamp("DTEND", endWall)];
  if (zone && !zoned && !allDay) {
    // A clock change can fall inside the event, so its length is checked in real time.
    const from = fromWallTime(startWall, zone);
    const to = text("end") ? fromWallTime(endWall, zone) : from + HOUR;
    if (to <= from)
      throw new ToolError("invalid_input", "The clocks change then, which leaves the event no time.", { fix: "Choose a start or end outside the clock change." });
    times[1] = `DTEND:${utcText(to)}`;
  }

  const alarms = [String(options.alert), String(options.alert2)]
    .filter((value, i, all) => value !== "none" && all.indexOf(value) === i)
    .flatMap((value) => {
      const minutes = Number(value);
      const length = !minutes ? "PT0M" : minutes % 1440 === 0 ? `P${minutes / 1440}D` : minutes % 60 === 0 ? `PT${minutes / 60}H` : `PT${minutes}M`;
      return ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(title)}`, `TRIGGER:${minutes ? "-" : ""}${length}`, "END:VALARM"];
    });

  const body = [
    ...(text("place") ? [`LOCATION:${escapeText(text("place"))}`] : []),
    ...(text("details") ? [`DESCRIPTION:${escapeText(text("details"))}`] : []),
    ...(rule.length ? [`RRULE:${rule.join(";")}`] : []),
  ];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TotumForge//Calendar file maker//EN",
    "CALSCALE:GREGORIAN",
    ...(zoned ? vtimezone(zone, startWall.year, lastYear) : []),
    "BEGIN:VEVENT",
    `UID:${hash([title, ...times, ...body].join("\n"))}@totumforge`,
    `DTSTAMP:${utcText(Date.now())}`,
    `SUMMARY:${escapeText(title)}`,
    ...times,
    ...body,
    ...alarms,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const ics = `${lines.map(fold).join("\r\n")}\r\n`;
  const blob = new Blob([ics], { type: "text/calendar" });
  return {
    kind: "file",
    file: { name: `${safeName(title).slice(0, 60)}.ics`, blob, type: "text/calendar" },
    facts: [allDay ? "All day" : zone || "Same clock time everywhere", repeat === "none" ? "Once" : "Repeats", count(alarms.length / 5, "alert")],
  };
};
