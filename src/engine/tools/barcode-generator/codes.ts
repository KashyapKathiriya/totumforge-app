import { ToolError } from "../../core/contract";

/** The GS1 check digit: from the right, digits count three times and once in turn. */
export function checkDigit(digits: string): number {
  const sum = [...digits].reverse().reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

/** UPC-E is a short form of UPC-A, and its check digit is the one of the long form. */
export function upceToUpca(short: string): string {
  const [system, a, b, c, d, e, f] = short;
  const body =
    f <= "2"
      ? `${a}${b}${f}0000${c}${d}${e}`
      : f === "3"
        ? `${a}${b}${c}00000${d}${e}`
        : f === "4"
          ? `${a}${b}${c}${d}00000${e}`
          : `${a}${b}${c}${d}${e}0000${f}`;
  return system + body;
}

export interface Symbology {
  bcid: string;
  /** Digits without the check digit, for the types that have one. */
  digits?: number;
  square?: boolean;
}
export const TYPES: Record<string, Symbology> = {
  code128: { bcid: "code128" },
  ean13: { bcid: "ean13", digits: 12 },
  ean8: { bcid: "ean8", digits: 7 },
  upca: { bcid: "upca", digits: 11 },
  upce: { bcid: "upce", digits: 7 },
  itf14: { bcid: "itf14", digits: 13 },
  code39: { bcid: "code39" },
  datamatrix: { bcid: "datamatrix", square: true },
};

/** Checks one line and adds or checks its check digit. Returns what the barcode will say. */
export function prepare(type: string, value: string, line: number): { text: string; added?: number } {
  const wrong = (why: string, fix: string) => new ToolError("invalid_input", `Line ${line}: ${why}`, { fix, at: { line, column: 1 } });
  const { digits } = TYPES[type];
  if (digits) {
    const clean = value.replace(/[\s-]/g, "");
    const name = type.toUpperCase();
    if (!/^\d+$/.test(clean) || (clean.length !== digits && clean.length !== digits + 1))
      throw wrong(`"${value}" does not fit ${name}.`, `Type ${digits} digits, or ${digits + 1} with the check digit.`);
    if (type === "upce" && clean[0] > "1") throw wrong(`UPC-E starts with 0 or 1.`, "Use UPC-A for this number.");
    const body = clean.slice(0, digits);
    const check = checkDigit(type === "upce" ? upceToUpca(body) : body);
    if (clean.length > digits && Number(clean[digits]) !== check)
      throw wrong(`The check digit of ${clean} should be ${check}.`, "Look for a mistyped digit, or leave the last one out.");
    return { text: body + check, added: clean.length === digits ? check : undefined };
  }
  if (type === "code39" && !/^[0-9A-Z\-. $/+%]+$/.test(value))
    throw wrong("Code 39 has only capital letters, digits, space and - . $ / + %", "Use Code 128 for other characters.");
  if (type === "code128" && /[^\x20-\x7e]/.test(value)) throw wrong("Code 128 takes plain English letters, digits and symbols.", "Use Data Matrix.");
  const limit = type === "datamatrix" ? 1500 : 80;
  if (value.length > limit) throw new ToolError("too_large", `Line ${line} is ${value.length} characters.`, { fix: `Keep it to ${limit}.` });
  return { text: value };
}
