import { ToolError } from "../../core/contract";

/** The plain tree that every format is read into and written from. */
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
/** What the conversion had to change or leave out. */
export type Losses = Set<string>;

export const isRecord = (value: Value): value is { [key: string]: Value } => typeof value === "object" && value !== null && !Array.isArray(value);
export const bad = (message: string, fix: string, details?: string) => new ToolError("invalid_input", message, { fix, details });
export const huge = () => new ToolError("too_large", "This data is too large or too deeply nested.", { fix: "Convert a smaller part of it." });

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
/** Text from CSV, XML or INI. Codes with leading zeros and very long ids stay text. */
export function typed(text: string): Value {
  if (text === "true") return true;
  if (text === "false") return false;
  if (text === "null") return null;
  if (!NUMBER.test(text)) return text;
  const number = Number(text);
  const whole = !/[.eE]/.test(text);
  if (
    !Number.isFinite(number) ||
    (whole && !Number.isSafeInteger(number)) ||
    (!whole && text.replace(/^-|\.|[eE].*$/g, "").replace(/^0+/, "").length > 17)
  )
    return text;
  return number;
}

/** Copies a parsed tree, turning dates into text and stopping at cycles made by YAML anchors. */
export function plain(value: unknown, losses: Losses): Value {
  let nodes = 0;
  const walk = (item: unknown, depth: number): Value => {
    if (depth > 100 || ++nodes > 1_000_000) throw huge();
    if (item === null || item === undefined) return null;
    if (item instanceof Date) {
      losses.add("Dates become text");
      return Number.isNaN(item.getTime()) ? String(item) : item.toISOString();
    }
    if (typeof item === "bigint") {
      losses.add("Very large numbers become text");
      return String(item);
    }
    if (typeof item === "number" && !Number.isFinite(item)) {
      losses.add("Infinity and NaN become text");
      return String(item);
    }
    if (Array.isArray(item)) return item.map((entry) => walk(entry, depth + 1));
    if (typeof item === "object") return Object.fromEntries(Object.entries(item).map(([key, entry]) => [key, walk(entry, depth + 1)]));
    return item as Value;
  };
  return walk(value, 0);
}
