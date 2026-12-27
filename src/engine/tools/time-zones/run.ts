import { ToolError, type RecordOutput, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { fromWallTime, isTimeZone, localTimeZone, offsetText, wallTime, zoneOffset, type WallTime } from "../../core/dates";

const MINUTE = 60_000;
const DAY = 86_400_000;

const CITIES: Record<string, string> = {
  utc: "UTC",
  gmt: "UTC",
  india: "Asia/Kolkata",
  kolkata: "Asia/Kolkata",
  mumbai: "Asia/Kolkata",
  delhi: "Asia/Kolkata",
  "new delhi": "Asia/Kolkata",
  bangalore: "Asia/Kolkata",
  bengaluru: "Asia/Kolkata",
  chennai: "Asia/Kolkata",
  hyderabad: "Asia/Kolkata",
  beijing: "Asia/Shanghai",
  "san francisco": "America/Los_Angeles",
  seattle: "America/Los_Angeles",
  boston: "America/New_York",
  washington: "America/New_York",
  miami: "America/New_York",
  dallas: "America/Chicago",
  houston: "America/Chicago",
  montreal: "America/Toronto",
  kyiv: "Europe/Kyiv",
};

let byCity: Map<string, string> | undefined;
function findZone(name: string): string {
  const key = name.toLowerCase().replace(/_/g, " ");
  if (Object.hasOwn(CITIES, key)) return CITIES[key];
  if (name.includes("/") && isTimeZone(name)) {
    // The engine may answer with an older name, so its answer is used only to repair the capitals.
    const known = new Intl.DateTimeFormat("en", { timeZone: name }).resolvedOptions().timeZone;
    return known.toLowerCase() === name.toLowerCase() ? known : canonicalCase(name);
  }
  byCity ??= new Map(Intl.supportedValuesOf("timeZone").map((zone) => [zone.split("/").at(-1)!.toLowerCase().replace(/_/g, " "), zone]));
  const found = byCity.get(key);
  if (found) return found;
  throw new ToolError("invalid_input", `“${name.slice(0, 40)}” is not a time zone or a known city.`, {
    fix: "Write a city such as London or Tokyo, or a zone name such as America/Denver.",
  });
}
/** Keeps newer names such as Asia/Kolkata, and only repairs the capitals. */
const canonicalCase = (name: string) => name.replace(/[A-Za-z]+/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const two = (n: number) => String(n).padStart(2, "0");
const utcDay = (wall: WallTime) => new Date(0).setUTCFullYear(wall.year, wall.month - 1, wall.day);
const clock = (time: number, zone: string) => {
  const wall = wallTime(time, zone);
  return `${two(wall.hour)}:${two(wall.minute)}`;
};
const label = (zone: string) => (zone === "UTC" ? "UTC" : `${zone.split("/").at(-1)!.replace(/_/g, " ")} (${zone})`);

/** Summer time puts a zone ahead of its offset in January or in July. */
function isSummer(time: number, zone: string) {
  const { year } = wallTime(time, zone);
  const standard = Math.min(zoneOffset(Date.UTC(year, 0, 1), zone), zoneOffset(Date.UTC(year, 6, 1), zone));
  return zoneOffset(time, zone) > standard;
}

/** The moment of a wall clock time, saying when the clocks skip it or show it twice. */
function moment(wall: WallTime, zone: string): { time: number; warning?: string } {
  if (Number.isNaN(fromWallTime(wall, "UTC")))
    throw new ToolError("invalid_input", "This date or time does not exist.", { fix: "Write it as 2026-12-25 15:30." });
  const utc = fromWallTime(wall, "UTC");
  const offsets = [...new Set([zoneOffset(utc - DAY, zone), zoneOffset(utc + DAY, zone)])];
  const times = offsets.map((offset) => utc - offset).filter((time) => time + zoneOffset(time, zone) === utc);
  if (times.length > 1) return { time: Math.min(...times), warning: "Clocks show this time twice. The first one is used" };
  if (times.length === 1) return { time: times[0] };
  const time = utc - offsets[0];
  return { time, warning: `Clocks skip this time. ${clock(time, zone)} is used` };
}

function readWhen(text: string, zone: string): { time: number; warning?: string } {
  if (!text || /^now$/i.test(text)) return { time: Math.floor(Date.now() / MINUTE) * MINUTE };
  const match = /^(?:(\d{4})-(\d{1,2})-(\d{1,2})|today)?(?:[T\s,]*(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?)?$/i.exec(text);
  const [, y, m, d, h, min, half] = match ?? [];
  // A lone number such as "15" is not clear enough to be a time.
  if (!match || (h && !min && !half) || (!h && !y && !/^today$/i.test(text)) || (half && (Number(h) < 1 || Number(h) > 12)))
    throw new ToolError("invalid_input", `“${text.slice(0, 40)}” is not a time.`, {
      fix: "Write 15:30, 3pm, 2026-12-25 15:30, or now.",
    });
  const today = wallTime(Date.now(), zone);
  let hour = Number(h ?? 0);
  if (half) hour = (hour % 12) + (/^p/i.test(half) ? 12 : 0);
  return moment(
    {
      year: Number(y ?? today.year),
      month: Number(m ?? today.month),
      day: Number(d ?? today.day),
      hour,
      minute: Number(min ?? 0),
      second: 0,
    },
    zone,
  );
}

/** Stretches of the day in the first zone, in steps of 15 minutes, that keep the most zones at work. */
function overlap(time: number, zones: string[], from: number, to: number): RecordOutput {
  const wall = wallTime(time, zones[0]);
  const midnight = { ...wall, hour: 0, minute: 0, second: 0 };
  const start = moment(midnight, zones[0]).time;
  const next = new Date(utcDay(wall) + DAY);
  const end = moment({ ...midnight, year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() }, zones[0]).time;

  const working = (at: number, zone: string) => {
    const { hour, minute } = wallTime(at, zone);
    const now = hour * 60 + minute;
    return from < to ? now >= from * 60 && now < to * 60 : now >= from * 60 || now < to * 60;
  };
  const slots: { at: number; inside: boolean[] }[] = [];
  for (let at = start; at < end; at += 15 * MINUTE) slots.push({ at, inside: zones.map((zone) => working(at, zone)) });
  const best = Math.max(...slots.map((slot) => slot.inside.filter(Boolean).length));
  const windows: { start: number; end: number; inside: boolean[] }[] = [];
  for (const { at, inside } of slots) {
    if (inside.filter(Boolean).length !== best) continue;
    const last = windows.at(-1);
    if (last && last.end === at && String(last.inside) === String(inside)) last.end = at + 15 * MINUTE;
    else windows.push({ start: at, end: at + 15 * MINUTE, inside });
  }

  const everyone = best === zones.length;
  if (best < 2 && zones.length > 1) {
    // Nothing is shared, so each place's working day is shown on the first place's clock.
    const rows = zones.map((zone, i) => {
      const spans: { start: number; end: number }[] = [];
      for (const { at, inside } of slots) {
        if (!inside[i]) continue;
        const last = spans.at(-1);
        if (last && last.end === at) last.end = at + 15 * MINUTE;
        else spans.push({ start: at, end: at + 15 * MINUTE });
      }
      const value = spans.map((s) => `${clock(s.start, zones[0])}–${clock(s.end, zones[0])}`).join(", ");
      return { label: label(zone), value: value || "Not at work on this day", note: `UTC${offsetText(zoneOffset(start, zone))}` };
    });
    return {
      kind: "record",
      rows,
      facts: ["No working hours are shared", `Times are in ${label(zones[0])}`, day.format(utcDay(wall))],
    };
  }
  const rows = zones.map((zone, i) => {
    const spans = windows.map((w) => {
      const first = wallTime(w.start, zone);
      const shift = Math.round((utcDay(first) - utcDay(wall)) / DAY);
      const out = w.inside[i] ? "" : " (outside hours)";
      const weekend = [0, 6].includes(new Date(utcDay(first)).getUTCDay()) ? ", weekend" : "";
      return `${clock(w.start, zone)}–${clock(w.end, zone)}${shift ? ` ${shift > 0 ? "+" : ""}${shift} day` : ""}${weekend}${out}`;
    });
    return { label: label(zone), value: spans.join(", "), note: `UTC${offsetText(zoneOffset(windows[0].start, zone))}` };
  });
  const minutes = windows.reduce((sum, w) => sum + (w.end - w.start) / MINUTE, 0);
  const length = `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  return {
    kind: "record",
    rows,
    facts: [
      everyone ? `${length} shared by all` : `No time suits all. Best: ${best} of ${zones.length}`,
      `${day.format(utcDay(wall))} in ${label(zones[0])}`,
      `Working hours ${two(from)}:00–${two(to)}:00`,
    ],
  };
}

export const run: RunTool = (inputs, options) => {
  const names = String(inputs.zones ?? "")
    .split(/[\n,;]+/)
    .map((name) => name.trim())
    .filter(Boolean);
  if (!names.length) throw new ToolError("invalid_input", "No time zones are listed.", { fix: "Write one city or zone on each line." });
  if (names.length > 30) throw new ToolError("too_large", "That is too many zones.", { fix: "List at most 30." });
  const zones = [...new Set(names.map(findZone))];
  const typed = String(options.from).trim();
  const source = typed ? findZone(typed) : zones[0] || localTimeZone();
  const { time, warning } = readWhen(String(inputs.when ?? "").trim(), source);

  if (options.mode === "overlap") {
    const [from, to] = [Number(options.start), Number(options.end)];
    if (from === to) throw new ToolError("invalid_input", "The working day is empty.", { fix: "Choose an end hour that differs from the start." });
    return overlap(time, [...new Set([source, ...zones])], from, to);
  }

  const base = utcDay(wallTime(time, source));
  const all = typed ? [...new Set([source, ...zones])] : zones;
  return {
    kind: "record",
    rows: all.map((zone) => {
      const wall = wallTime(time, zone);
      const shift = Math.round((utcDay(wall) - base) / DAY);
      return {
        label: label(zone),
        value: `${day.format(utcDay(wall))}, ${two(wall.hour)}:${two(wall.minute)}`,
        note: [
          `UTC${offsetText(zoneOffset(time, zone))}`,
          isSummer(time, zone) ? "daylight saving" : "",
          Math.abs(shift) > 1 ? `${Math.abs(shift)} days ${shift > 0 ? "later" : "earlier"}` : shift ? `${shift > 0 ? "next" : "previous"} day` : "",
        ]
          .filter(Boolean)
          .join(", "),
      };
    }),
    facts: [count(all.length, "zone"), `Time read in ${source}`, ...(warning ? [warning] : [])],
  };
};
