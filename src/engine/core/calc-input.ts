import { ToolError } from "./contract";

/** Reads a number as people type it: spaces, thousands commas, a currency sign or % are ignored. */
export function readNumber(value: unknown, label: string, range: { min?: number; max?: number; empty?: number } = {}): number {
  const text = String(value ?? "")
    .trim()
    .replace(/[\s_$€£¥%]|,(?=\d{3}(\D|$))/g, "");
  if (!text && range.empty !== undefined) return range.empty;
  const number = text ? Number(text) : NaN;
  const { min = -1e15, max = 1e15 } = range;
  if (!Number.isFinite(number))
    throw new ToolError("invalid_input", `${label} is not a number.`, { fix: `Write ${label.toLowerCase()} in digits, such as 12.5.` });
  if (number < min || number > max)
    throw new ToolError("invalid_input", `${label} is out of range.`, {
      fix: `Use a value from ${min.toLocaleString("en")} to ${max.toLocaleString("en")}.`,
    });
  return number;
}

export const money = (value: number) => (value || 0).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Up to `digits` significant digits, without trailing zeros. */
export const short = (value: number, digits = 6) => String(Number(value.toPrecision(digits)) || 0);
