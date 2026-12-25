/**
 * Reads ZIP, TAR and GZ with limits, so that a small archive cannot fill the memory.
 * Every unpacked byte is counted while it arrives. Declared sizes are not trusted.
 */
import { ToolError } from "./contract";
import { crc32 } from "./png-write";

export const LIMITS = { archive: 500 * 1024 ** 2, total: 500 * 1024 ** 2, entries: 5000, ratio: 200, ratioFrom: 50 * 1024 ** 2 };

export interface ArchiveEntry {
  /** As written in the archive. Clean it with safePath before using it. */
  path: string;
  /** Declared size. For ZIP it is only checked when the entry is read. */
  size: number;
  kind: "file" | "folder" | "other";
  read: () => Promise<Uint8Array<ArrayBuffer>>;
}

const damaged = (what: string) => new ToolError("invalid_input", `The ${what} is damaged.`, { fix: "Download or create the archive again." });
export const tooBig = (why: string) => new ToolError("too_large", why, { fix: "Unpack it with a desktop program that you trust." });
const manyEntries = () => tooBig(`The archive has more than ${LIMITS.entries.toLocaleString("en")} entries.`);

/** Unpacks a stream and stops as soon as it grows past `limit` bytes. */
async function inflate(blob: Blob, format: "gzip" | "deflate-raw", limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = blob.stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        throw tooBig("The content unpacks to much more than it says or than this tool allows.");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw damaged("compressed data");
  }
  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

export function readZip(bytes: Uint8Array<ArrayBuffer>): ArchiveEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && end > bytes.length - 22 - 65536 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw damaged("ZIP");
  const total = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (total === 0xffff || at === 0xffffffff)
    throw new ToolError("unsupported_format", "This is a ZIP64 archive, which this tool does not read.", { fix: "Use a desktop program." });
  if (total > LIMITS.entries) throw manyEntries();
  const entries: ArchiveEntry[] = [];
  for (let i = 0; i < total; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw damaged("ZIP");
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const packed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const mode = view.getUint32(at + 38, true) >>> 16;
    const local = view.getUint32(at + 42, true);
    const raw = bytes.subarray(at + 46, at + 46 + nameLength);
    // Old archives without the UTF-8 flag mostly hold plain ASCII.
    const path = new TextDecoder(flags & 0x800 ? "utf-8" : "windows-1252").decode(raw);
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const link = (mode & 0o170000) === 0o120000;
    entries.push({
      path,
      size,
      kind: path.endsWith("/") ? "folder" : link ? "other" : "file",
      read: async () => {
        if (flags & 1) throw new ToolError("password_required", "This ZIP is locked with a password.", { fix: "Unlock it with a desktop program." });
        if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) throw damaged("ZIP");
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        if (start + packed > bytes.length) throw damaged("ZIP");
        const data = bytes.subarray(start, start + packed);
        if (method !== 0 && method !== 8)
          throw new ToolError("unsupported_format", `“${path}” uses a compression this tool does not read.`, { fix: "Use a desktop program." });
        const out = method === 0 ? data.slice() : await inflate(new Blob([data]), "deflate-raw", size);
        if (out.length !== size || crc32(out) !== crc) throw damaged(`file “${path}”`);
        return out;
      },
    });
  }
  return entries;
}

const text = (bytes: Uint8Array) => {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end < 0 ? bytes : bytes.subarray(0, end));
};
/** Octal digits, or the binary form that GNU tar uses for large numbers. */
function number(field: Uint8Array): number {
  if (field[0] & 0x80) return field.reduce((sum, byte, i) => sum * 256 + (i ? byte : byte & 0x7f), 0);
  const digits = text(field).trim();
  return /^[0-7]*$/.test(digits) ? parseInt(digits || "0", 8) : NaN;
}
export function isTarHeader(block: Uint8Array): boolean {
  if (block.length < 512) return false;
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : block[i];
  return number(block.subarray(148, 156)) === sum;
}

/** Records written as "length key=value\n". */
function paxRecords(data: Uint8Array): Record<string, string> {
  const records: Record<string, string> = {};
  let at = 0;
  while (at < data.length) {
    const space = data.indexOf(32, at);
    const length = Number(text(data.subarray(at, space)));
    if (space < 0 || !Number.isInteger(length) || length <= 0 || at + length > data.length) break;
    const record = new TextDecoder().decode(data.subarray(space + 1, at + length - 1));
    const equals = record.indexOf("=");
    if (equals > 0) records[record.slice(0, equals)] = record.slice(equals + 1);
    at += length;
  }
  return records;
}

export function readTar(bytes: Uint8Array<ArrayBuffer>): ArchiveEntry[] {
  const entries: ArchiveEntry[] = [];
  let longName = "";
  let pax: Record<string, string> = {};
  let headers = 0;
  for (let at = 0; at + 512 <= bytes.length;) {
    const head = bytes.subarray(at, at + 512);
    if (head.every((byte) => byte === 0)) break;
    if (!isTarHeader(head)) throw damaged("TAR");
    if (++headers > LIMITS.entries * 2) throw manyEntries();
    const type = String.fromCharCode(head[156] || 48);
    const own = number(head.subarray(124, 136));
    const size = pax.size !== undefined && !"xgL".includes(type) ? Number(pax.size) : own;
    const start = at + 512;
    if (!Number.isSafeInteger(size) || size < 0 || start + size > bytes.length) throw damaged("TAR");
    const data = bytes.subarray(start, start + size);
    at = start + Math.ceil(size / 512) * 512;
    if (type === "L") longName = text(data);
    else if (type === "x") pax = paxRecords(data);
    else if (type !== "g" && type !== "K") {
      const prefix = text(head.subarray(257, 262)) === "ustar" && head[262] === 0 ? text(head.subarray(345, 500)) : "";
      const path = pax.path || longName || (prefix ? `${prefix}/${text(head.subarray(0, 100))}` : text(head.subarray(0, 100)));
      const kind = type === "5" || path.endsWith("/") ? "folder" : type === "0" || type === "7" ? "file" : "other";
      entries.push({ path, size: kind === "file" ? size : 0, kind, read: async () => data.slice() });
      longName = "";
      pax = {};
      if (entries.length > LIMITS.entries) throw manyEntries();
    }
  }
  return entries;
}

export interface Archive {
  format: "ZIP" | "TAR" | "TAR.GZ" | "GZ";
  entries: ArchiveEntry[];
}

export async function openArchive(blob: Blob, name: string): Promise<Archive> {
  if (blob.size > LIMITS.archive) throw tooBig("The archive is over 500 MB.");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 3 || bytes[2] === 5)) return { format: "ZIP", entries: readZip(bytes) };
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const data = await inflate(blob, "gzip", LIMITS.total);
    if (data.length > LIMITS.ratioFrom && data.length > bytes.length * LIMITS.ratio)
      throw tooBig("This unpacks to over 200 times its size, which is how a decompression bomb looks.");
    if (isTarHeader(data)) return { format: "TAR.GZ", entries: readTar(data) };
    const inner = name.replace(/\.gz$/i, "").replace(/\.tgz$/i, ".tar");
    return { format: "GZ", entries: [{ path: inner === name ? `${name}.out` : inner, size: data.length, kind: "file", read: async () => data }] };
  }
  if (isTarHeader(bytes)) return { format: "TAR", entries: readTar(bytes) };
  throw new ToolError("unsupported_format", `${name} is not a ZIP, TAR or GZ archive.`, {
    fix: "RAR, 7z, BZ2 and XZ need a desktop program.",
  });
}
