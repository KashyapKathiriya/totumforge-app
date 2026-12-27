import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const bad = () => new ToolError("invalid_input", "This is not written in that base.", { fix: "Check the base, or switch to Encode." });

/** Base58 and Base62 read the bytes as one big number. Leading zero bytes are kept as leading zero digits. */
function toBig(bytes: Uint8Array, alphabet: string) {
  const base = BigInt(alphabet.length);
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let text = "";
  for (; value; value /= base) text = alphabet[Number(value % base)] + text;
  let zeros = 0;
  while (zeros < bytes.length && !bytes[zeros]) zeros++;
  return alphabet[0].repeat(zeros) + text;
}
function fromBig(text: string, alphabet: string) {
  const base = BigInt(alphabet.length);
  let value = 0n;
  for (const c of text) {
    const digit = alphabet.indexOf(c);
    if (digit < 0) throw bad();
    value = value * base + BigInt(digit);
  }
  const bytes: number[] = [];
  for (; value; value >>= 8n) bytes.push(Number(value & 255n));
  let zeros = 0;
  while (text[zeros] === alphabet[0]) zeros++;
  return [...Array<number>(zeros).fill(0), ...bytes.reverse()];
}

const radix = (bytes: Uint8Array, base: number, width: number) => [...bytes].map((b) => b.toString(base).padStart(width, "0"));
function unradix(text: string, base: number, width: number) {
  const clean = text.replace(/0x|[\s,:]/gi, "");
  const allowed = base === 16 ? /^[\da-f]*$/i : /^[01]*$/;
  if (!allowed.test(clean) || clean.length % width) throw bad();
  return (clean.match(new RegExp(`.{${width}}`, "g")) ?? []).map((part) => parseInt(part, base));
}

function base32(bytes: Uint8Array) {
  let bits = 0;
  let value = 0;
  let text = "";
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xfff;
    bits += 8;
    for (; bits >= 5; bits -= 5) text += BASE32[(value >> (bits - 5)) & 31];
  }
  if (bits) text += BASE32[(value << (5 - bits)) & 31];
  return text.padEnd(Math.ceil(text.length / 8) * 8, "=");
}
function unbase32(text: string) {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  const clean = text.toUpperCase().replace(/\s|=+\s*$/g, "");
  // No number of whole bytes gives 1, 3 or 6 letters at the end, so part of the text is missing.
  if ([1, 3, 6].includes(clean.length % 8)) throw bad();
  for (const c of clean) {
    const digit = BASE32.indexOf(c);
    if (digit < 0) throw bad();
    value = ((value << 5) | digit) & 0xfff;
    bits += 5;
    if (bits >= 8) bytes.push((value >> (bits -= 8)) & 255);
  }
  return bytes;
}

function ascii85(bytes: Uint8Array) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 4) {
    const part = bytes.subarray(i, i + 4);
    let value = 0;
    for (let j = 0; j < 4; j++) value = value * 256 + (part[j] ?? 0);
    if (value === 0 && part.length === 4) {
      text += "z";
      continue;
    }
    let group = "";
    for (let j = 0; j < 5; j++, value = Math.floor(value / 85)) group = String.fromCharCode(33 + (value % 85)) + group;
    text += group.slice(0, part.length + 1);
  }
  return text;
}
function unascii85(text: string) {
  const clean = text
    .replace(/\s/g, "")
    .replace(/^<~|~>$/g, "")
    .replaceAll("z", "!!!!!");
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 5) {
    const part = clean.slice(i, i + 5);
    if (!/^[!-u]{2,5}$/.test(part)) throw bad();
    let value = 0;
    for (const c of part.padEnd(5, "u")) value = value * 85 + c.charCodeAt(0) - 33;
    if (value > 0xffffffff) throw bad();
    bytes.push(...[24, 16, 8, 0].map((shift) => (value >>> shift) & 255).slice(0, part.length - 1));
  }
  return bytes;
}

const CODECS: Record<string, { limit?: number; encode: (bytes: Uint8Array) => string; decode: (text: string) => number[] }> = {
  hex: { encode: (b) => radix(b, 16, 2).join(""), decode: (t) => unradix(t, 16, 2) },
  binary: { encode: (b) => radix(b, 2, 8).join(" "), decode: (t) => unradix(t, 2, 8) },
  base32: { encode: base32, decode: unbase32 },
  // Big-number bases get slow as the text grows.
  base58: { limit: 10_000, encode: (b) => toBig(b, BASE58), decode: (t) => fromBig(t.trim(), BASE58) },
  base62: { limit: 10_000, encode: (b) => toBig(b, BASE62), decode: (t) => fromBig(t.trim(), BASE62) },
  base85: { encode: ascii85, decode: unascii85 },
};

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const codec = CODECS[String(options.base)];
  if (codec.limit && text.length > codec.limit)
    throw new ToolError("too_large", "This base handles up to 10,000 characters.", { fix: "Use hex or Base32 for longer text." });
  if (options.mode === "encode") {
    const bytes = new TextEncoder().encode(text);
    return { ...textOutput(codec.encode(bytes), [count(bytes.length, "byte")]), wrap: true };
  }
  const bytes = new Uint8Array(codec.decode(text));
  try {
    return { ...textOutput(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes), [count(bytes.length, "byte")]), wrap: true };
  } catch {
    throw new ToolError("invalid_input", "The bytes are not text.", { fix: "Check the base. Files cannot be shown here." });
  }
};
