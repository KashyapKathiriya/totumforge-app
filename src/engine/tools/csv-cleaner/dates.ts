import { validDate } from "../../core/table";

export type DateOrder = "dmy" | "mdy";
export interface FoundDate {
  /** ISO text, or null when day and month could be either way round. */
  iso: string | null;
  /** What the numbers prove about the order, for the rest of the column. */
  proves?: DateOrder;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const monthNumber = (word: string) => {
  const lower = word.toLowerCase();
  if (lower === "sept") return 9;
  return lower.length < 3 ? 0 : MONTHS.findIndex((month) => month === lower || month.slice(0, 3) === lower) + 1;
};
const fullYear = (text: string) => (text.length === 4 ? Number(text) : Number(text) + (Number(text) < 70 ? 2000 : 1900));
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (year: number, month: number, day: number) => (validDate(year, month, day) ? `${year}-${pad(month)}-${pad(day)}` : null);

/** Reads a date written in a common way. Returns null when the cell is not a date. */
export function findDate(cell: string, order?: DateOrder): FoundDate | null {
  const text = cell.trim();
  let match = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/.exec(text);
  if (match) {
    const found = iso(Number(match[1]), Number(match[3]), Number(match[4]));
    return found ? { iso: found } : null;
  }
  match = /^(\d{1,2})(?:st|nd|rd|th)?[ -]([A-Za-z]+)\.?,?[ -](\d{4}|\d\d)$/.exec(text);
  const other = match ? null : /^([A-Za-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/.exec(text);
  if (match || other) {
    const [day, word, year] = match ? [match[1], match[2], match[3]] : [other![2], other![1], other![3]];
    const found = iso(fullYear(year), monthNumber(word), Number(day));
    return found ? { iso: found } : null;
  }
  match = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d\d)$/.exec(text);
  if (!match) return null;
  const [a, b, year] = [Number(match[1]), Number(match[3]), fullYear(match[4])];
  const asDmy = iso(year, b, a);
  const asMdy = iso(year, a, b);
  if (!asDmy && !asMdy) return null;
  if (!asMdy) return { iso: order === "mdy" ? null : asDmy, proves: "dmy" };
  if (!asDmy) return { iso: order === "dmy" ? null : asMdy, proves: "mdy" };
  if (asDmy === asMdy) return { iso: asDmy };
  return { iso: order === "dmy" ? asDmy : order === "mdy" ? asMdy : null };
}
