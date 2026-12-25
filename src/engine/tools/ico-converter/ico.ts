import { zlibSync } from "fflate";
import { ToolError } from "../../core/contract";

export interface IconEntry {
  width: number;
  height: number;
  bits: number;
  png: Uint8Array<ArrayBuffer>;
}

const damaged = (name: string) => new ToolError("invalid_input", `${name} is damaged or not an icon.`, { fix: "Use the original .ico file." });

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Uint8Array) => (bytes.reduce((c, byte) => CRC[(c ^ byte) & 0xff] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

/** A plain RGBA PNG, so icons stored as bitmaps keep their exact pixels. */
export function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array<ArrayBuffer> {
  const chunk = (type: string, data: Uint8Array) => {
    const bytes = new Uint8Array(data.length + 12);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, data.length);
    bytes.set(
      [...type].map((c) => c.charCodeAt(0)),
      4,
    );
    bytes.set(data, 8);
    view.setUint32(data.length + 8, crc32(bytes.subarray(4, data.length + 8)));
    return bytes;
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 6], 8);
  // Each row starts with its filter, which is 0 for none.
  const rows = new Uint8Array(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) rows.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", zlibSync(rows)),
    chunk("IEND", new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  parts.reduce((at, part) => (png.set(part, at), at + part.length), 0);
  return png;
}

/** The bitmap form inside an ICO: a BMP header, colors, then a one-bit mask, all bottom row first. */
function decodeDib(data: Uint8Array, name: string) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.length < 40) throw damaged(name);
  const header = view.getUint32(0, true);
  const width = view.getInt32(4, true);
  // The stored height counts the colors and the mask together.
  const height = view.getInt32(8, true) / 2;
  const bits = view.getUint16(14, true);
  if (header < 40 || width < 1 || height < 1 || width > 1024 || height > 1024 || !Number.isInteger(height) || view.getUint32(16, true) !== 0)
    throw damaged(name);
  if (![1, 4, 8, 24, 32].includes(bits)) throw damaged(name);
  const colors = bits <= 8 ? view.getUint32(32, true) || 1 << bits : 0;
  const palette = header;
  const pixels = palette + colors * 4;
  const rowSize = Math.ceil((width * bits) / 32) * 4;
  const maskSize = Math.ceil(width / 32) * 4;
  const mask = pixels + rowSize * height;
  if (mask > data.length) throw damaged(name);
  const hasMask = mask + maskSize * height <= data.length;
  const rgba = new Uint8Array(width * height * 4);
  let anyAlpha = false;
  for (let y = 0; y < height; y++) {
    const row = pixels + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4;
      let from: number;
      if (bits <= 8) {
        const index = (data[row + Math.floor((x * bits) / 8)] >> (8 - bits - ((x * bits) % 8))) & ((1 << bits) - 1);
        from = palette + index * 4;
      } else from = row + x * (bits / 8);
      rgba.set([data[from + 2], data[from + 1], data[from]], out);
      rgba[out + 3] = bits === 32 ? data[from + 3] : 255;
      anyAlpha ||= bits === 32 && data[from + 3] > 0;
    }
  }
  // Only the mask says what is see-through, unless 32-bit colors carry their own alpha.
  if (!anyAlpha)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const clear = hasMask && (data[mask + (height - 1 - y) * maskSize + (x >> 3)] >> (7 - (x % 8))) & 1;
        rgba[(y * width + x) * 4 + 3] = clear ? 0 : 255;
      }
  return { width, height, bits, rgba };
}

export const isIcon = (bytes: Uint8Array) =>
  bytes.length >= 6 && bytes[0] === 0 && bytes[1] === 0 && (bytes[2] === 1 || bytes[2] === 2) && bytes[3] === 0;

/** Every picture inside an ICO or cursor file, as PNG. */
export function readIco(bytes: Uint8Array<ArrayBuffer>, name: string): IconEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const total = isIcon(bytes) ? view.getUint16(4, true) : 0;
  if (!total || total > 100 || 6 + total * 16 > bytes.length) throw damaged(name);
  return Array.from({ length: total }, (_, i) => {
    const size = view.getUint32(14 + i * 16, true);
    const offset = view.getUint32(18 + i * 16, true);
    if (!size || offset + size > bytes.length) throw damaged(name);
    const data = bytes.slice(offset, offset + size);
    if (data[0] === 0x89 && data[1] === 0x50 && data.length > 24) {
      const png = new DataView(data.buffer);
      const bits = data[24] * ([1, 0, 3, 1, 2, 0, 4][data[25]] ?? 1);
      return { width: png.getUint32(16), height: png.getUint32(20), bits, png: data };
    }
    const { width, height, bits, rgba } = decodeDib(data, name);
    return { width, height, bits, png: encodePng(width, height, rgba) };
  });
}
