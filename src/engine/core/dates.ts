/** Dates in any time zone, without a library. */

export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};
export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const formats = new Map<string, Intl.DateTimeFormat>();
/** What a clock in this zone shows. */
export function wallTime(time: number, timeZone: string): WallTime {
  let format = formats.get(timeZone);
  if (!format) {
    const number = "numeric";
    format = new Intl.DateTimeFormat("en-u-ca-iso8601-nu-latn", {
      timeZone,
      hourCycle: "h23",
      era: "short",
      year: number,
      month: number,
      day: number,
      hour: number,
      minute: number,
      second: number,
    });
    formats.set(timeZone, format);
  }
  const parts = Object.fromEntries(format.formatToParts(time).map(({ type, value }) => [type, value]));
  const year = /^b/i.test(parts.era ?? "") ? 1 - Number(parts.year) : Number(parts.year);
  return {
    year,
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

const asUtc = ({ year, month, day, hour, minute, second }: WallTime) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second);
  return date.getTime();
};
/** Milliseconds that a zone is ahead of UTC at this moment. */
export const zoneOffset = (time: number, timeZone: string) => asUtc(wallTime(time, timeZone)) - Math.floor(time / 1000) * 1000;

/**
 * The moment when a clock in this zone shows this time. NaN when the date does not exist.
 * A time the clock shows twice means the first of the two, and a time it skips moves forward.
 */
export function fromWallTime(wall: WallTime, timeZone: string): number {
  const utc = asUtc(wall);
  const date = new Date(utc);
  if (date.getUTCMonth() !== wall.month - 1 || date.getUTCDate() !== wall.day || wall.hour > 23 || wall.minute > 59 || wall.second > 59) return NaN;
  // The offsets on both sides of any clock change near this time.
  const before = zoneOffset(utc - 86_400_000, timeZone);
  const after = zoneOffset(utc + 86_400_000, timeZone);
  const shown = [utc - before, utc - after].filter((time) => utc - zoneOffset(time, timeZone) === time);
  return shown.length ? Math.min(...shown) : utc - before;
}

const two = (n: number) => String(n).padStart(2, "0");
export function offsetText(milliseconds: number): string {
  const minutes = Math.round(Math.abs(milliseconds) / 60_000);
  return `${milliseconds < 0 ? "-" : "+"}${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

/** Such as "2026-12-24T23:30:00+05:30". */
export function isoInZone(time: number, timeZone: string): string {
  const { year, month, day, hour, minute, second } = wallTime(time, timeZone);
  const milliseconds = ((time % 1000) + 1000) % 1000;
  const years = year >= 0 && year <= 9999 ? String(year).padStart(4, "0") : `${year < 0 ? "-" : "+"}${String(Math.abs(year)).padStart(6, "0")}`;
  const fraction = milliseconds ? `.${String(milliseconds).padStart(3, "0")}` : "";
  return `${years}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}:${two(second)}${fraction}${offsetText(zoneOffset(time, timeZone))}`;
}

const longFormat = (timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
/** Such as "Thu, 24 Dec 2026, 23:30:00". */
export const longDate = (time: number, timeZone: string) => longFormat(timeZone).format(time);

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_556_952],
  ["month", 2_629_746],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
];
/** Such as "in 3 days" or "2 hours ago". */
export function relativeTime(time: number, now = Date.now()): string {
  const seconds = (time - now) / 1000;
  const [unit, size] = UNITS.find(([, size]) => Math.abs(seconds) >= size) ?? UNITS.at(-1)!;
  const amount = Math.trunc(seconds / size);
  // "yesterday" and "last month" name calendar days and months, which an elapsed time is not.
  return new Intl.RelativeTimeFormat("en", { numeric: amount === 0 ? "auto" : "always" }).format(amount, unit);
}
