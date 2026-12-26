import { ToolError } from "./contract";

/**
 * Writes a typed number with a point and no grouping. "1,500" and "1,00,000" are grouped,
 * "1,5" and "1.234,5" use a decimal comma. Anything else comes back unchanged.
 */
export function ungroup(text: string): string {
  if (!text.includes(",")) return text;
  if (/^[+-]?(?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d?(?:,\d\d)*,\d{3})(?:\.\d*)?$/.test(text)) return text.replaceAll(",", "");
  if (/^[+-]?\d*,\d+$/.test(text)) return text.replace(",", ".");
  if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(text)) return text.replaceAll(".", "").replace(",", ".");
  return text;
}

/** Reads a number as people type it: spaces, thousands commas, a currency sign or % are ignored. */
export function readNumber(value: unknown, label: string, range: { min?: number; max?: number; empty?: number } = {}): number {
  const text = ungroup(String(value ?? "").replace(/[\s_$€£¥%]/g, ""));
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
