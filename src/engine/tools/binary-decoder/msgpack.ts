import { ToolError } from "../../core/contract";

const MAX_DEPTH = 100;
const MAX_ITEMS = 500_000;

export const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
/** A 64-bit number stays a number while it is exact, and becomes text beyond that. */
export const exact = (n: bigint) => (n >= BigInt(Number.MIN_SAFE_INTEGER) && n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : n.toString());

/** Reads every MessagePack value in the data. */
export function decodeMsgpack(bytes: Uint8Array): unknown[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  let items = 0;
  const fail = (message: string) =>
    new ToolError("invalid_input", `This is not MessagePack: ${message} at byte ${at}.`, {
      fix: "Check that the data is complete, or choose Protobuf.",
    });
  const take = (n: number) => {
    if (at + n > bytes.length) throw fail("the data ends early");
    at += n;
    return at - n;
  };
  const uint = (size: 1 | 2 | 4) => {
    const from = take(size);
    return size === 1 ? view.getUint8(from) : size === 2 ? view.getUint16(from) : view.getUint32(from);
  };
  const raw = (n: number) => {
    const from = take(n);
    return bytes.subarray(from, at);
  };
  const text = (n: number) => new TextDecoder().decode(raw(n));
  const ext = (n: number) => {
    const type = view.getInt8(take(1));
    const data = raw(n);
    if (type !== -1 || ![4, 8, 12].includes(n)) return { $ext: type, hex: hex(data) };
    // The timestamp extension, in its 32, 64 and 96-bit forms.
    const d = new DataView(data.buffer, data.byteOffset, n);
    let seconds: number;
    let nanos = 0;
    if (n === 4) seconds = d.getUint32(0);
    else if (n === 8) {
      const both = d.getBigUint64(0);
      nanos = Number(both >> BigInt(34));
      seconds = Number(both & ((BigInt(1) << BigInt(34)) - BigInt(1)));
    } else {
      nanos = d.getUint32(0);
      seconds = Number(d.getBigInt64(4));
    }
    const time = new Date(seconds * 1000);
    if (Number.isNaN(time.getTime())) return { $timestamp: { seconds, nanos } };
    const iso = time.toISOString().slice(0, -5);
    return { $timestamp: nanos ? `${iso}.${String(nanos).padStart(9, "0")}Z` : `${iso}Z` };
  };
  const array = (n: number, depth: number) => {
    const out: unknown[] = [];
    for (let i = 0; i < n; i++) out.push(value(depth + 1));
    return out;
  };
  const map = (n: number, depth: number) => {
    const entries: [string, unknown][] = [];
    for (let i = 0; i < n; i++) {
      const key = value(depth + 1);
      entries.push([typeof key === "string" ? key : JSON.stringify(key), value(depth + 1)]);
    }
    return Object.fromEntries(entries);
  };
  const value = (depth: number): unknown => {
    if (depth > MAX_DEPTH) throw fail("it is nested too deeply");
    if (++items > MAX_ITEMS) throw new ToolError("too_large", "This holds over 500,000 values.", { fix: "Decode a smaller part." });
    const b = uint(1);
    if (b < 0x80) return b;
    if (b < 0x90) return map(b & 15, depth);
    if (b < 0xa0) return array(b & 15, depth);
    if (b < 0xc0) return text(b & 31);
    if (b >= 0xe0) return b - 256;
    switch (b) {
      case 0xc0:
        return null;
      case 0xc2:
        return false;
      case 0xc3:
        return true;
      case 0xc4:
      case 0xc5:
      case 0xc6:
        return { $binary: hex(raw(uint(([1, 2, 4] as const)[b - 0xc4]))) };
      case 0xc7:
      case 0xc8:
      case 0xc9:
        return ext(uint(([1, 2, 4] as const)[b - 0xc7]));
      case 0xca:
        return view.getFloat32(take(4));
      case 0xcb:
        return view.getFloat64(take(8));
      case 0xcc:
        return uint(1);
      case 0xcd:
        return uint(2);
      case 0xce:
        return uint(4);
      case 0xcf:
        return exact(view.getBigUint64(take(8)));
      case 0xd0:
        return view.getInt8(take(1));
      case 0xd1:
        return view.getInt16(take(2));
      case 0xd2:
        return view.getInt32(take(4));
      case 0xd3:
        return exact(view.getBigInt64(take(8)));
      case 0xd4:
      case 0xd5:
      case 0xd6:
      case 0xd7:
      case 0xd8:
        return ext(1 << (b - 0xd4));
      case 0xd9:
      case 0xda:
      case 0xdb:
        return text(uint(([1, 2, 4] as const)[b - 0xd9]));
      case 0xdc:
        return array(uint(2), depth);
      case 0xdd:
        return array(uint(4), depth);
      case 0xde:
        return map(uint(2), depth);
      case 0xdf:
        return map(uint(4), depth);
      default:
        at--;
        throw fail("there is a byte that is never used");
    }
  };
  const out: unknown[] = [];
  while (at < bytes.length) out.push(value(0));
  return out;
}
