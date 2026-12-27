export const LEVELS = ["error", "warn", "info", "debug", "other"] as const;
export type Level = (typeof LEVELS)[number];

const WORDS: Record<string, Level> = {
  fatal: "error",
  critical: "error",
  crit: "error",
  error: "error",
  err: "error",
  severe: "error",
  emerg: "error",
  alert: "error",
  panic: "error",
  warning: "warn",
  warn: "warn",
  info: "info",
  notice: "info",
  debug: "debug",
  trace: "debug",
  verbose: "debug",
  fine: "debug",
};
const BRACKETED =
  /(?:\[|<|\blevel["']?\s*[=:]\s*["']?)(fatal|critical|crit|error|err|severe|emerg|alert|panic|warning|warn|info|notice|debug|trace|verbose|fine)\b/i;
/** Without brackets only capital words count, so that "no error" in a message is not an error. */
const CAPITAL = /\b(FATAL|CRITICAL|CRIT|ERROR|ERR|SEVERE|EMERG|ALERT|PANIC|WARNING|WARN|INFO|NOTICE|DEBUG|TRACE|VERBOSE|FINE)\b/;

export function levelOf(line: string): Level | null {
  const head = line.slice(0, 300);
  const found = BRACKETED.exec(head) ?? CAPITAL.exec(head);
  return found ? WORDS[found[1].toLowerCase()] : null;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const ISO = /(\d{4})[-/](\d\d)[-/](\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d+))?)?(Z|[+-]\d\d:?\d\d)?/;
const APACHE = /(\d\d)\/([A-Za-z]{3})\/(\d{4}):(\d\d):(\d\d):(\d\d)(?: ([+-]\d{4}))?/;
const SYSLOG = /^([A-Z][a-z]{2}) {1,2}(\d{1,2}) (\d\d):(\d\d):(\d\d)/;

const offset = (zone: string | undefined) => {
  if (!zone || zone === "Z") return 0;
  const digits = zone.slice(1).replace(":", "");
  return (zone[0] === "-" ? -1 : 1) * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2))) * 60_000;
};

/**
 * Milliseconds since 1970. Times without a zone are read as they are written, as if they were UTC.
 * Syslog leaves the year out, so it is the last one in which that day came before `latest`.
 */
export function timeOf(line: string, latest = Date.now()): number | null {
  const head = line.slice(0, 200);
  let m = ISO.exec(head);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0), m[7] ? Math.floor(Number(`0.${m[7]}`) * 1000) : 0) - offset(m[8]);
  m = APACHE.exec(head);
  if (m) return Date.UTC(+m[3], MONTHS.indexOf(m[2].toLowerCase()), +m[1], +m[4], +m[5], +m[6]) - offset(m[7]);
  m = SYSLOG.exec(head);
  if (m && MONTHS.includes(m[1].toLowerCase())) {
    const [, month, day, hour, minute, second] = m;
    const inYear = (year: number) => Date.UTC(year, MONTHS.indexOf(month.toLowerCase()), +day, +hour, +minute, +second);
    const year = new Date(latest).getUTCFullYear();
    // A day to spare, because the zone of the log is not known.
    return inYear(year) > latest + 86_400_000 ? inYear(year - 1) : inYear(year);
  }
  const epoch = /"(?:time|ts|timestamp)"\s*:\s*(\d{10}(?:\d{3})?)\b/.exec(head);
  if (epoch) return Number(epoch[1]) * (epoch[1].length === 10 ? 1000 : 1);
  return null;
}
