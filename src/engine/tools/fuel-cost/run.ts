import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const KM_PER_MI = 1.609344;
const US_GAL = 3.785411784;
const UK_GAL = 4.54609;

const bad = (what: string, text: string, fix: string) => new ToolError("invalid_input", `“${text.slice(0, 30)}” is not ${what}.`, { fix });
const num = (text: string) => Number(text.replace(",", "."));

/** Litres or kWh, and which of the two. */
interface Use {
  amount: number;
  electric: boolean;
  imperial?: boolean;
  /** Measured the US way, where a price with no unit is for a gallon. */
  gallons?: boolean;
}

function readDistance(text: string) {
  const match = /^(\d+(?:[.,]\d+)?)\s*(km|kms|mi|miles?)?$/i.exec(text.replace(/,(?=\d{3}\b)/g, ""));
  const km = num(match?.[1] ?? "") * (/^mi/i.test(match?.[2] ?? "") ? KM_PER_MI : 1);
  if (!(km > 0 && km <= 1e7)) throw bad("a distance", text, "Write it like 450 km or 280 miles.");
  return { km, miles: /^mi/i.test(match?.[2] ?? "") };
}

/** Energy used over a distance. */
function readEfficiency(text: string, km: number): Use {
  const match = /^(\d+(?:[.,]\d+)?)\s*(.+)$/.exec(text);
  const value = num(match?.[1] ?? "");
  const unit = (match?.[2] ?? "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/litres?|liters?/g, "l")
    .replace(/miles?/g, "mi");
  const miles = km / KM_PER_MI;
  const imperial = /uk|imp/.test(unit);
  const known: Record<string, () => Use> = {
    "l/100km": () => ({ amount: (km / 100) * value, electric: false }),
    "km/l": () => ({ amount: km / value, electric: false }),
    mpg: () => ({ amount: (miles / value) * US_GAL, electric: false, gallons: true }),
    mpgus: () => ({ amount: (miles / value) * US_GAL, electric: false, gallons: true }),
    mpguk: () => ({ amount: (miles / value) * UK_GAL, electric: false, imperial }),
    mpgimp: () => ({ amount: (miles / value) * UK_GAL, electric: false, imperial }),
    "kwh/100km": () => ({ amount: (km / 100) * value, electric: true }),
    "kwh/100mi": () => ({ amount: (miles / 100) * value, electric: true }),
    "wh/km": () => ({ amount: (km * value) / 1000, electric: true }),
    "wh/mi": () => ({ amount: (miles * value) / 1000, electric: true }),
    "km/kwh": () => ({ amount: km / value, electric: true }),
    "mi/kwh": () => ({ amount: miles / value, electric: true }),
  };
  const key = unit.replace(/[()]/g, "");
  if (!(value > 0) || !Object.hasOwn(known, key)) throw bad("an efficiency", text, "Write it like 6.5 L/100km, 15 km/L, 35 mpg or 18 kWh/100km.");
  return known[key]();
}

/** Energy used over some hours. */
function readRate(text: string, hours: number): Use {
  const match = /^(\d+(?:[.,]\d+)?)\s*(l\/h|l\/hr|gal\/h|gal\/hr|kw|w)$/i.exec(text.replace(/litres?|liters?/i, "L").replace(/\s*\/\s*/, "/"));
  const value = num(match?.[1] ?? "");
  if (!match || !(value > 0)) throw bad("a rate of use", text, "Write it like 2.5 L/h, 0.8 gal/h, 1.5 kW or 100 W.");
  const unit = match[2].toLowerCase();
  if (unit.startsWith("l")) return { amount: value * hours, electric: false };
  if (unit.startsWith("g")) return { amount: value * hours * US_GAL, electric: false, gallons: true };
  return { amount: (value * hours) / (unit === "w" ? 1000 : 1), electric: true };
}

function readHours(text: string) {
  const match = /^(?:(\d+):([0-5]\d)|(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|min|mins|minutes?)?)$/i.exec(text);
  let hours = NaN;
  if (match?.[1]) hours = Number(match[1]) + Number(match[2]) / 60;
  else if (match) hours = num(match[3]) / (/^m/i.test(match[4] ?? "") ? 60 : 1);
  if (!(hours > 0 && hours <= 1e6)) throw bad("a length of time", text, "Write it like 6 h, 90 min or 2:30.");
  return hours;
}

/** The price of one litre or one kWh, with the currency sign as written. */
function readPrice(text: string, use: Use) {
  const match = /^([^\d\s.,-]{0,4})\s*(\d+(?:[.,]\d+)?)\s*([^\d\s/]{0,4}?)\s*(?:(?:\/|per\s+)\s*([a-z]+))?$/i.exec(text);
  if (!match) throw bad("a price", text, "Write it like 1.65, $3.40/gal or 0.28 per kWh.");
  const [, before, amount, after, per = ""] = match;
  const unit = per.toLowerCase();
  const gallon = unit ? /^gal/.test(unit) : !!use.gallons;
  const fits = !unit || (use.electric ? unit === "kwh" : gallon || /^(l|litres?|liters?)$/.test(unit));
  if (!fits)
    throw bad(
      `a price for ${use.electric ? "electricity" : "fuel"}`,
      text,
      use.electric ? "Give the price per kWh." : "Give the price per litre or per gallon.",
    );
  const size = use.imperial ? UK_GAL : US_GAL;
  const basis = use.electric ? "kWh" : gallon ? `${use.imperial ? "UK" : "US"} gallon` : "litre";
  // "15,000" is fifteen thousand. "1,659" is a price per litre with a decimal comma, except in money without cents.
  const grouped = /^\d{2,3},\d{3}$/.test(amount) || (/^\d,\d{3}$/.test(amount) && /^(₩|₫|¥|rp|krw|vnd|idr|jpy)$/i.test(before || after));
  return { each: (grouped ? Number(amount.replace(",", "")) : num(amount)) / (gallon ? size : 1), before, after, basis };
}

export const run: RunTool = (inputs, options) => {
  const text = (id: string) => String(inputs[id] ?? "").trim();
  const trips = options.round ? 2 : 1;
  const people = Number(options.people);
  const byDistance = options.measure === "distance";

  let km = 0;
  let miles = false;
  let hours = 0;
  let use: Use;
  if (byDistance) {
    const distance = readDistance(text("distance"));
    km = distance.km * trips;
    miles = distance.miles;
    use = readEfficiency(text("efficiency"), km);
  } else {
    hours = readHours(text("hours")) * trips;
    use = readRate(text("rate"), hours);
  }
  const price = readPrice(text("price"), use);
  const total = use.amount * price.each;
  const money = (value: number) => {
    const amount = value.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${price.before}${amount}${price.after ? ` ${price.after}` : ""}`;
  };
  const fixed = (value: number) => Number(value.toFixed(2)).toLocaleString("en");
  const volume = use.electric
    ? `${fixed(use.amount)} kWh`
    : `${fixed(use.amount)} L (${fixed(use.amount / (use.imperial ? UK_GAL : US_GAL))} ${use.imperial ? "UK" : "US"} gal)`;

  const rows: [string, string][] = [
    ["Total cost", money(total)],
    [use.electric ? "Electricity used" : "Fuel used", volume],
  ];
  if (byDistance) {
    const far = miles ? km / KM_PER_MI : km;
    rows.push(["Distance", `${fixed(far)} ${miles ? "mi" : "km"}`], [miles ? "Cost per mile" : "Cost per km", money(total / far)]);
  } else rows.push(["Time", `${fixed(hours)} h`], ["Cost per hour", money(total / hours)]);
  if (people > 1) rows.push(["Cost per person", money(total / people)]);
  return recordOutput(rows, [`Price per ${price.basis}`, ...(options.round ? ["There and back"] : []), ...(people > 1 ? [`Split between ${people}`] : [])]);
};
