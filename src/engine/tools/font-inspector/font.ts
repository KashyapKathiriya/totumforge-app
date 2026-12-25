import { unzlibSync } from "fflate";
import { ToolError } from "../../core/contract";

export interface Font {
  format: string;
  outlines: string;
  tables: Map<string, DataView>;
  fontsInFile: number;
}

const unsupported = (message: string, fix: string) => new ToolError("unsupported_format", message, { fix });
const tag = (view: DataView, at: number) =>
  String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
const MOST_UNPACKED = 80 * 1024 * 1024;

/** Reads the table directory of TTF, OTF, WOFF and the first font of a collection. */
export function openFont(bytes: Uint8Array): Font {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12) throw unsupported("This is not a font.", "Open a TTF, OTF or WOFF file.");
  const magic = tag(view, 0);
  if (magic === "wOF2") throw unsupported("WOFF2 cannot be read yet.", "Open the TTF, OTF or WOFF version of the font.");
  const tables = new Map<string, DataView>();
  const table = (offset: number, length: number) => new DataView(bytes.buffer, bytes.byteOffset + offset, length);
  const isSfnt = (value: number) => value === 0x00010000 || value === 0x4f54544f || value === 0x74727565;
  let fontsInFile = 1;

  if (magic === "wOFF") {
    let unpacked = 0;
    for (let i = 0, count = view.getUint16(12); i < count; i++) {
      const at = 44 + i * 20;
      const [offset, packed, length] = [view.getUint32(at + 4), view.getUint32(at + 8), view.getUint32(at + 12)];
      if ((unpacked += length) > MOST_UNPACKED) throw new ToolError("too_large", "This font unpacks too large.", { fix: "Open a smaller font." });
      const stored = bytes.subarray(offset, offset + packed);
      const data = packed < length ? unzlibSync(stored, { out: new Uint8Array(length) }) : stored.slice(0, length);
      tables.set(tag(view, at), new DataView(data.buffer, data.byteOffset, data.byteLength));
    }
  } else {
    let start = 0;
    if (magic === "ttcf") {
      fontsInFile = view.getUint32(8);
      start = view.getUint32(12);
    }
    if (!isSfnt(view.getUint32(start))) throw unsupported("This is not a font.", "Open a TTF, OTF or WOFF file.");
    for (let i = 0, count = view.getUint16(start + 4); i < count; i++) {
      const at = start + 12 + i * 16;
      tables.set(tag(view, at), table(view.getUint32(at + 8), view.getUint32(at + 12)));
    }
  }
  const cff = tables.has("CFF ") || tables.has("CFF2");
  const format = magic === "wOFF" ? "WOFF" : magic === "ttcf" ? "Font collection" : cff ? "OpenType (OTF)" : "TrueType (TTF)";
  return { format, outlines: cff ? "PostScript (CFF)" : tables.has("glyf") ? "TrueType" : "Bitmap or color only", tables, fontsInFile };
}

export function names(font: Font): Map<number, string> {
  const found = new Map<number, [rank: number, text: string]>();
  const view = font.tables.get("name");
  if (!view) return new Map();
  const strings = view.getUint16(4);
  for (let i = 0, count = view.getUint16(2); i < count; i++) {
    const at = 6 + i * 12;
    const [platform, language, id, length, offset] = [0, 4, 6, 8, 10].map((n) => view.getUint16(at + n));
    // US English from Windows first, then Unicode, then Mac Roman.
    const rank = platform === 3 ? (language === 0x409 ? 4 : 2) : platform === 0 ? 3 : language === 0 ? 1 : 0;
    if (!rank || (found.get(id)?.[0] ?? 0) >= rank) continue;
    const data = new Uint8Array(view.buffer, view.byteOffset + strings + offset, length);
    const text = new TextDecoder(platform === 1 ? "macintosh" : "utf-16be").decode(data).trim();
    if (text) found.set(id, [rank, text]);
  }
  return new Map([...found].map(([id, [, text]]) => [id, text]));
}

/** The character ranges the font has glyphs for. */
export function characters(font: Font): [number, number][] {
  const view = font.tables.get("cmap");
  if (!view) return [];
  const subtables = Array.from({ length: view.getUint16(2) }, (_, i) => {
    const offset = view.getUint32(8 + i * 8);
    return { offset, platform: view.getUint16(4 + i * 8), encoding: view.getUint16(6 + i * 8), format: view.getUint16(offset) };
  }).filter((t) => t.platform === 0 || (t.platform === 3 && (t.encoding === 0 || t.encoding === 1 || t.encoding === 10)));
  const best = subtables.find((t) => t.format === 12) ?? subtables.find((t) => t.format === 4);
  if (!best) return [];
  const ranges: [number, number][] = [];
  const at = best.offset;
  if (best.format === 12) {
    for (let i = 0, count = Math.min(view.getUint32(at + 12), 100_000); i < count; i++) {
      const [start, end] = [view.getUint32(at + 16 + i * 12), view.getUint32(at + 20 + i * 12)];
      if (start <= end && end <= 0x10ffff) ranges.push([start, end]);
    }
  } else {
    const segments = view.getUint16(at + 6) / 2;
    for (let i = 0; i < segments; i++) {
      const end = view.getUint16(at + 14 + i * 2);
      const start = view.getUint16(at + 16 + segments * 2 + i * 2);
      if (start <= end && start !== 0xffff) ranges.push([start, Math.min(end, 0xfffe)]);
    }
  }
  return ranges.sort((a, b) => a[0] - b[0]);
}

export function features(font: Font): string[] {
  const found = new Set<string>();
  for (const name of ["GSUB", "GPOS"]) {
    const view = font.tables.get(name);
    if (!view) continue;
    const list = view.getUint16(6);
    for (let i = 0, count = view.getUint16(list); i < count; i++) found.add(tag(view, list + 2 + i * 6));
  }
  return [...found].sort();
}

export function axes(font: Font) {
  const view = font.tables.get("fvar");
  if (!view) return { axes: [], instances: [] as number[] };
  const [start, count, size, instances, instanceSize] = [4, 8, 10, 12, 14].map((n) => view.getUint16(n));
  return {
    axes: Array.from({ length: count }, (_, i) => {
      const at = start + i * size;
      const [min, normal, max] = [4, 8, 12].map((n) => view.getInt32(at + n) / 65536);
      return { tag: tag(view, at), min, normal, max, name: view.getUint16(at + 18) };
    }),
    instances: Array.from({ length: Math.min(instances, 200) }, (_, i) => view.getUint16(start + count * size + i * instanceSize)),
  };
}
