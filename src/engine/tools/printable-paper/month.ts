import { ToolError } from "../../core/contract";

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The weeks of a month, with 0 where a day belongs to another month. */
export function monthGrid(year: number, month: number, monday: boolean): number[][] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first - (monday ? 1 : 0) + 7) % 7;
  const cells = [...Array<number>(lead).fill(0), ...Array.from({ length }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Year and month pairs to print. An empty box means now. */
export function whichMonths(year: string, month: string, whole: boolean, now = new Date()): [number, number][] {
  const y = year.trim() ? Number(year) : now.getFullYear();
  if (!Number.isInteger(y) || y < 1900 || y > 2200)
    throw new ToolError("invalid_input", `"${year}" is not a year.`, { fix: "Use a year from 1900 to 2200." });
  if (whole) return MONTHS.map((_, i) => [y, i + 1]);
  const m = Number(month) || now.getMonth() + 1;
  return [[y, m]];
}
