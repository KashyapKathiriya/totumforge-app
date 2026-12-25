import { ToolError, type RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const PREFIX: Record<string, number> = { "0b": 2, "0o": 8, "0x": 16 };
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
const LONGEST = 2000;

/** Groups digits from the right, such as "1100 0000". */
const grouped = (digits: string, size: number) => digits.replace(new RegExp(`(?!^)(?=(?:.{${size}})+$)`, "g"), " ");

export const run: RunTool = (inputs, options) => {
  const typed = String(inputs.number ?? "").trim();
  let text = typed.toLowerCase().replace(/[\s_,]/g, "");
  const negative = text.startsWith("-");
  if (negative || text.startsWith("+")) text = text.slice(1);
  const prefixed = PREFIX[text.slice(0, 2)];
  const base = options.from === "auto" ? (prefixed ?? 10) : Number(options.from);
  if (prefixed === base) text = text.slice(2);
  if (text.length > LONGEST) throw new ToolError("too_large", `Numbers up to ${LONGEST} digits fit here.`, { fix: "Use a shorter number." });

  let size = 0n;
  for (const digit of text) {
    const value = DIGITS.indexOf(digit);
    if (value < 0 || value >= base)
      throw new ToolError("invalid_input", `“${digit}” is not a digit in base ${base}.`, { fix: "Change “Read as”, or add 0x, 0b or 0o in front." });
    size = size * BigInt(base) + BigInt(value);
  }
  if (!text) throw new ToolError("invalid_input", "There are no digits.", { fix: "Type a number such as 255 or 0xff." });

  const sign = negative && size ? "-" : "";
  const write = (radix: number) => sign + size.toString(radix);
  const other = Number(options.other);
  const rows: [string, string][] = [
    ["Decimal", sign + size.toString().replace(/\B(?=(\d{3})+$)/g, ",")],
    ["Hex", sign + size.toString(16).toUpperCase()],
    ["Binary", sign + grouped(size.toString(2), 4)],
    ["Octal", write(8)],
  ];
  if (![2, 8, 10, 16].includes(other)) rows.push([`Base ${other}`, write(other)]);
  if (sign) {
    // The smallest ordinary width that holds the number.
    const width = [8, 16, 32, 64, 128].find((bits) => size <= 1n << BigInt(bits - 1));
    if (width) rows.push([`Two’s complement, ${width} bit`, grouped(((1n << BigInt(width)) - size).toString(2).padStart(width, "0"), 4)]);
  }
  return recordOutput(rows, [count(size ? size.toString(2).length : 1, "bit"), `Read as base ${base}`]);
};
