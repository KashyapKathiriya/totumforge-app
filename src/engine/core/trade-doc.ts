import Papa from "papaparse";
import { ToolError } from "./contract";
import { embedPicture, GREY, line, plainSpaces, rule, wrap, write, type Sheet } from "./pdf-sheet";
import type { EngineFile } from "./contract";

/** What invoices, receipts and packing slips share: the list of items, the money and the page. */

export interface Item {
  name: string;
  quantity: number;
  /** In the smallest unit of the currency, such as cents. A unit price can be a part of one. */
  price: number;
  /** Percent. Undefined takes the rate of the whole document. */
  tax?: number;
}

export interface Money {
  code: string;
  digits: number;
  format: (minor: number) => string;
  /** A price for one, which can have more places than a sum: 0.0125. */
  unit: (minor: number) => string;
}

export function money(code: string): Money {
  const currency = code.trim().toUpperCase();
  let format: Intl.NumberFormat;
  try {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError();
    format = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "symbol" });
  } catch {
    throw new ToolError("invalid_input", `"${code}" is not a currency code.`, { fix: "Use three letters, such as USD, EUR or INR." });
  }
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  const finer = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "symbol", maximumFractionDigits: digits + 4 });
  const write = (using: Intl.NumberFormat, minor: number, most: number) => {
    const amount = minor / 10 ** digits;
    const text = plainSpaces(using.format(amount));
    // The built-in PDF fonts write only a few currency signs, so the others are spelled with their code.
    return /^[\x20-\x7e£¥€]*$/.test(text)
      ? text
      : `${currency} ${amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: most })}`;
  };
  return {
    code: currency,
    digits,
    format: (minor) => write(format, minor, digits),
    unit: (minor) => write(finer, minor, digits + 4),
  };
}

export function percent(text: string, what: string): number {
  const clean = text.trim().replace(/%$/, "").trim();
  if (!clean) return 0;
  const value = Number(clean);
  if (!Number.isFinite(value) || value < 0 || value > 100)
    throw new ToolError("invalid_input", `${what} "${text}" is not a percentage.`, { fix: "Type a number from 0 to 100." });
  return value;
}

const number = (text: string) => (/^-?(\d+(\.\d*)?|\.\d+)$/.test(text) ? Number(text) : NaN);

/** One item per line: description, quantity, price, tax percent. Commas or tabs, quotes around a comma. */
export function parseItems(text: string, currency: Money, priced = true): Item[] {
  if (!text.trim()) throw new ToolError("invalid_input", "There are no items.", { fix: "Write one per line, such as: Oak shelf, 2, 45.00" });
  if (text.length > 100_000) throw new ToolError("too_large", "The list of items is too long.", { fix: "Keep it under 500 lines." });
  const delimiter = text.includes("\t") ? "\t" : ",";
  const rows = Papa.parse<string[]>(text.trim(), { delimiter, skipEmptyLines: "greedy" }).data.map((row) => row.map((cell) => cell.trim()));
  // A heading row from a spreadsheet is left out.
  if (rows.length > 1 && /^(description|item|name|product)$/i.test(rows[0][0])) rows.shift();
  if (rows.length > 500) throw new ToolError("too_large", `${rows.length} items are too many.`, { fix: "Keep it under 500 lines." });
  return rows.map((row, i) => {
    const fail = (message: string, fix: string) => new ToolError("invalid_input", `Item ${i + 1}: ${message}`, { fix });
    const [name, amount = "", price = "", tax = ""] = row;
    if (!name) throw fail("the description is missing.", "Start the line with what it is.");
    if (row.slice(4).some(Boolean))
      throw fail("there are too many parts.", "Put quotes around a description with a comma, and write 1200 rather than 1,200.");
    const quantity = amount ? number(amount) : 1;
    if (!Number.isFinite(quantity) || Math.abs(quantity) > 1e6) throw fail(`"${amount}" is not a quantity.`, "Use a number, such as 2 or 1.5.");
    if (!priced) return { name, quantity, price: 0 };
    const value = number(price.replace(/^[$£€₹]\s*/, ""));
    if (!Number.isFinite(value) || Math.abs(value) > 1e9)
      throw fail(price ? `"${price}" is not a price.` : "the price is missing.", "Write: description, quantity, price");
    return { name, quantity, price: Number((value * 10 ** currency.digits).toFixed(4)), tax: tax ? percent(tax, "The tax") : undefined };
  });
}

/** Halves go away from zero, so a refund mirrors its sale. */
const round = (value: number) => Math.sign(value) * Math.round(Math.abs(value) + 1e-7);
export const amountOf = (item: Item) => round(item.quantity * item.price);

export function totals(items: Item[], taxRate: number, discountRate = 0) {
  const subtotal = items.reduce((sum, item) => sum + amountOf(item), 0);
  const discount = round((subtotal * discountRate) / 100);
  const bases = new Map<number, number>();
  for (const item of items) {
    const rate = item.tax ?? taxRate;
    bases.set(rate, (bases.get(rate) ?? 0) + amountOf(item));
  }
  // Tax is worked out on what is left after the discount, once for each rate.
  const taxes = [...bases]
    .filter(([rate]) => rate > 0)
    .sort(([a], [b]) => a - b)
    .map(([rate, base]) => ({ rate, amount: round((base * (1 - discountRate / 100) * rate) / 100) }));
  return { subtotal, discount, taxes, total: subtotal - discount + taxes.reduce((sum, tax) => sum + tax.amount, 0) };
}

/** "Name; street; town" becomes one line each. */
export const addressLines = (text: string) =>
  text
    .split(/[;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);

export function isoDate(text: string, fallback?: string): string {
  const value = text.trim() || fallback || new Date().toISOString().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  if (!date || date.getUTCDate() !== +match![3])
    throw new ToolError("invalid_input", `"${value}" is not a date.`, { fix: "Write it as 2027-01-31." });
  return value;
}

export interface Heading {
  title: string;
  /** Lines about the business, the first one large. */
  sender: string[];
  logo?: EngineFile;
  /** Label and value pairs beside the title, such as the number and date. */
  details: [string, string][];
}

/** Logo and sender on the left, title and details on the right. */
export async function heading(sheet: Sheet, { title, sender, logo, details }: Heading, small = false) {
  const top = sheet.y;
  const size = small ? 8.5 : 10;
  if (logo) {
    const image = await embedPicture(sheet.pdf, logo);
    const scale = Math.min((small ? 90 : 160) / image.width, (small ? 40 : 56) / image.height, 1);
    sheet.page.drawImage(image, { x: sheet.margin, y: sheet.y - image.height * scale, width: image.width * scale, height: image.height * scale });
    sheet.y -= image.height * scale + 8;
  }
  const column = small ? sheet.room : sheet.room * 0.55;
  sender.forEach((text, i) =>
    write(sheet, text, { width: column, size: i ? size : size + 3, font: i ? sheet.regular : sheet.bold, color: i ? GREY : undefined }),
  );
  const after = sheet.y;
  const x = small ? sheet.margin : sheet.margin + sheet.room * 0.55;
  const width = small ? sheet.room : sheet.room * 0.45;
  sheet.y = small ? after - 6 : top;
  write(sheet, title, { x, width, size: small ? 13 : 22, font: sheet.bold, color: sheet.accent, align: small ? "left" : "right" });
  sheet.y -= 4;
  for (const [label, value] of details.filter(([, value]) => value))
    write(sheet, `${label}: ${value}`, { x, width, size, align: small ? "left" : "right" });
  sheet.y = Math.min(after, sheet.y) - (small ? 8 : 20);
}

export interface Column {
  title: string;
  /** Share of the width. */
  share: number;
  right?: boolean;
}

/** A table that repeats its heading on each new page. The first column wraps. */
export function table(sheet: Sheet, columns: Column[], rows: string[][], size = 10) {
  const shares = columns.reduce((sum, column) => sum + column.share, 0);
  const widths = columns.map((column) => (sheet.room * column.share) / shares);
  const cells = (texts: string[], bold: boolean) => {
    let x = sheet.margin;
    texts.forEach((text, i) => {
      line(sheet, text, sheet.y, {
        x: x + 2,
        width: widths[i] - 4,
        size,
        font: bold ? sheet.bold : sheet.regular,
        align: columns[i].right ? "right" : "left",
      });
      x += widths[i];
    });
  };
  const head = () => {
    cells(
      columns.map((column) => column.title),
      true,
    );
    sheet.y -= size * 1.5;
    rule(sheet, sheet.y, sheet.accent, 1.2);
    sheet.y -= size * 0.5;
  };
  sheet.need(size * 6);
  head();
  for (const [first, ...rest] of rows) {
    const lines = wrap(first, sheet.regular, size, widths[0] - 4);
    lines.forEach((text, i) => {
      if (sheet.need(size * 1.6)) head();
      cells([text, ...rest.map((cell) => (i ? "" : cell))], false);
      sheet.y -= size * 1.35;
    });
    sheet.y -= size * 0.25;
    rule(sheet);
    sheet.y -= size * 0.5;
  }
}

/** Label and amount lines under the table, on the right. The last is the total. */
export function sums(sheet: Sheet, rows: [string, string][], size = 10, share = 0.5) {
  sheet.need(size * 1.6 * rows.length + 8);
  const x = sheet.margin + sheet.room * (1 - share);
  const width = sheet.room * share - 2;
  rows.forEach(([label, value], i) => {
    const last = i === rows.length - 1;
    const style = { x, width, size: last ? size + 2 : size, font: last ? sheet.bold : sheet.regular };
    if (last) {
      rule(sheet, sheet.y + 1, sheet.accent, 1.2, x, width);
      sheet.y -= 5;
    }
    line(sheet, label, sheet.y, style);
    line(sheet, value, sheet.y, { ...style, align: "right" });
    sheet.y -= size * (last ? 2 : 1.6);
  });
}
