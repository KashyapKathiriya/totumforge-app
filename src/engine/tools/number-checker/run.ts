import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

/** Lengths from the IBAN registry, for the countries asked about most. */
const IBAN_LENGTHS: Record<string, number> = {
  AD: 24,
  AE: 23,
  AT: 20,
  BE: 16,
  BG: 22,
  BH: 22,
  BR: 29,
  CH: 21,
  CY: 28,
  CZ: 24,
  DE: 22,
  DK: 18,
  EE: 20,
  EG: 29,
  ES: 24,
  FI: 18,
  FR: 27,
  GB: 22,
  GR: 27,
  HR: 21,
  HU: 28,
  IE: 22,
  IL: 23,
  IS: 26,
  IT: 27,
  JO: 30,
  KW: 30,
  LB: 28,
  LI: 21,
  LT: 20,
  LU: 20,
  LV: 21,
  MC: 27,
  MT: 31,
  NL: 18,
  NO: 15,
  PK: 24,
  PL: 28,
  PT: 25,
  QA: 29,
  RO: 24,
  RS: 22,
  SA: 24,
  SE: 24,
  SI: 19,
  SK: 24,
  TR: 26,
  UA: 29,
};
const CARDS: [string, RegExp, number[]][] = [
  ["American Express", /^3[47]/, [15]],
  ["Visa", /^4/, [13, 16, 19]],
  ["Mastercard", /^(5[1-5]|2(2[2-9]|[3-6]|7[01]|720))/, [16]],
  ["RuPay", /^(508|60|65|81|82)/, [16]],
  ["Diners Club", /^(30[0-5]|36|38)/, [14, 16, 19]],
];

/** Every second digit from the right is doubled. */
const luhn = (digits: string) =>
  [...digits].reverse().reduce((sum, digit, i) => sum + (i % 2 ? (Number(digit) * 2) % 9 || (digit === "9" ? 9 : 0) : Number(digit)), 0) % 10 === 0;
/** EAN, UPC and ISBN-13 weigh the digits 3 and 1 in turn from the right. */
const gtin = (digits: string) => [...digits].reverse().reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0;
const isbn10 = (text: string) => [...text].reduce((sum, c, i) => sum + (c === "X" ? 10 : Number(c)) * (10 - i), 0) % 11 === 0;

/** The number with its letters written as 10 to 35, taken modulo 97 a digit at a time. */
function iban(text: string) {
  let rest = 0;
  for (const c of text.slice(4) + text.slice(0, 4)) for (const digit of String(parseInt(c, 36))) rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1;
}

export const run: RunTool = (inputs) => {
  const text = String(inputs.number ?? "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
  const answer = (kind: string, valid: boolean, more: [string, string][] = []) =>
    recordOutput(
      [["Result", valid ? "The check digits are right" : "The check digits are wrong"], ["Read as", kind], ...more],
      ["Checks the digits only, not that the account or item exists"],
    );

  if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(text)) {
    const country = text.slice(0, 2);
    const length = IBAN_LENGTHS[country];
    if (length && text.length !== length)
      return recordOutput(
        [
          ["Result", `An IBAN from ${country} has ${length} characters, and this has ${text.length}`],
          ["Read as", "IBAN"],
        ],
        [],
      );
    return answer("IBAN", iban(text), [["Country", country]]);
  }
  if (/^\d{9}[\dX]$/.test(text)) return answer("ISBN-10", isbn10(text));
  if (/^97[89]\d{10}$/.test(text)) return answer("ISBN-13", gtin(text));
  if (/^\d{8}$|^\d{12,13}$/.test(text) && gtin(text)) return answer(text.length === 12 ? "UPC-A barcode" : `EAN-${text.length} barcode`, true);
  if (/^\d{12,19}$/.test(text)) {
    const card = CARDS.find(([, start, lengths]) => start.test(text) && lengths.includes(text.length));
    if (card || text.length > 13) return answer(card ? `${card[0]} card` : "Card number", luhn(text));
  }
  if (/^\d{8}$|^\d{12,13}$/.test(text)) return answer("Barcode", false);
  throw new ToolError("invalid_input", "This is not a number the tool knows.", { fix: "Type a card, IBAN, ISBN, EAN or UPC number." });
};
