import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const METRES: Record<string, number> = { km: 1000, mi: 1609.344, m: 1 };
const RACES: Record<string, number> = { marathon: 42_195, "half marathon": 21_097.5, half: 21_097.5 };

const bad = (what: string, text: string, fix: string) => new ToolError("invalid_input", `“${text.slice(0, 30)}” is not ${what}.`, { fix });

function readDistance(text: string, unit: string) {
  const race = text.toLowerCase().replace(/[\s-]+/g, " ");
  if (Object.hasOwn(RACES, race)) return RACES[race];
  const match = /^(\d+(?:\.\d+)?)\s*(km|k|kms|kilomet(?:er|re)s?|mi|miles?|m|met(?:er|re)s?)?$/i.exec(text);
  const written = match?.[2]?.toLowerCase();
  const used = !written ? unit : written.startsWith("k") ? "km" : written.startsWith("mi") ? "mi" : "m";
  const metres = Number(match?.[1]) * METRES[used];
  if (!(metres > 0 && metres <= 1_000_000)) throw bad("a distance", text, "Write it like 10 km, 5 mi, 400 m or half marathon.");
  return metres;
}

/** Seconds, from 1:45:00, 25:30, 1h 45m or a number of minutes. */
function readTime(text: string) {
  const colon = /^(?:(\d+):)?(\d+):([0-5]?\d(?:\.\d+)?)$/.exec(text);
  const words =
    /^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|r)?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?)?\s*(?:(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?)?$/i.exec(text);
  let seconds = NaN;
  if (colon) seconds = Number(colon[1] ?? 0) * 3600 + Number(colon[2]) * 60 + Number(colon[3]);
  else if (/^\d+(\.\d+)?$/.test(text)) seconds = Number(text) * 60;
  else if (words && text) seconds = Number(words[1] ?? 0) * 3600 + Number(words[2] ?? 0) * 60 + Number(words[3] ?? 0);
  if (!(seconds > 0 && seconds <= 3_600_000)) throw bad("a time", text, "Write it like 45:30, 1:45:00 or 1h 45m.");
  return seconds;
}

/** Seconds for each metre, from 5:30, 5:30 /km or 8:00/mi. */
function readPace(text: string, unit: string) {
  const match = /^(\d+):([0-5]\d(?:\.\d+)?)\s*(?:(?:\/|per )\s*(km|mi|mile))?$/i.exec(text);
  const seconds = Number(match?.[1]) * 60 + Number(match?.[2]);
  if (!(seconds > 0)) throw bad("a pace", text, "Write minutes and seconds, like 5:30 /km or 8:45 /mi.");
  const used = match?.[3] ? (match[3].toLowerCase() === "km" ? "km" : "mi") : unit;
  return seconds / METRES[used];
}

const two = (n: number) => String(n).padStart(2, "0");
function clock(seconds: number) {
  const whole = Math.round(seconds);
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
const round = (n: number) => String(Number(n.toFixed(3)));

export const run: RunTool = (inputs, options) => {
  const unit = String(options.unit);
  const mode = String(options.mode);
  const text = (id: string) => String(inputs[id] ?? "").trim();
  let metres = 0;
  let seconds = 0;
  let pace = 0;
  if (mode !== "distance") metres = readDistance(text("distance"), unit);
  if (mode !== "time") seconds = readTime(text("time"));
  if (mode !== "pace") pace = readPace(text("pace"), unit);
  if (mode === "pace") pace = seconds / metres;
  else if (mode === "time") seconds = pace * metres;
  else metres = seconds / pace;

  const perHour = 3600 / pace;
  const rows: [string, string][] = [
    ["Distance", `${round(metres / 1000)} km (${round(metres / METRES.mi)} mi)`],
    ["Time", clock(seconds)],
    ["Pace per km", clock(pace * 1000)],
    ["Pace per mile", clock(pace * METRES.mi)],
    ["Speed", `${(perHour / 1000).toFixed(2)} km/h (${(perHour / METRES.mi).toFixed(2)} mph)`],
  ];
  const facts = ["Splits assume an even pace"];
  if (options.splits) {
    const length = METRES[unit];
    const full = Math.floor(metres / length + 1e-9);
    if (full > 200) facts.push("Too long to list splits");
    else {
      for (let i = 1; i <= full; i++) rows.push([`Split ${i} ${unit}`, clock(pace * length * i)]);
      if (metres - full * length > 0.5) rows.push([`Finish ${round(metres / length)} ${unit}`, clock(seconds)]);
      facts.unshift(count(full, "full split"));
    }
  } else facts.length = 0;
  return recordOutput(rows, facts);
};
