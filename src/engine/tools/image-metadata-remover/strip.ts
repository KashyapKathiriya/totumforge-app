import { ToolError } from "../../core/contract";

/**
 * Takes the metadata out of an image file and copies the picture itself as it is, so no quality is lost.
 * A photo that was taken sideways keeps one number that says so. Without it the photo would show turned.
 */
export interface Stripped {
  parts: Uint8Array<ArrayBuffer>[];
  /** What was removed, in plain words. */
  removed: string[];
  width: number;
  height: number;
}
type Bytes = Uint8Array<ArrayBuffer>;

const text = (bytes: Bytes, start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length));
const joined = (...parts: (Uint8Array | number[])[]): Bytes => {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
const damaged = () =>
  new ToolError("invalid_input", "This image is damaged.", { fix: "Open it in an image editor, save a new copy and add that one." });

const CAMERA = "camera details";
const PLACE = "location";
const EDITING = "editing and author details";

/** Reads the first list of an Exif block: the direction of the photo, and whether it has a location. */
function readExif(tiff: Bytes): { orientation: number; found: string[] } {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  let orientation = 1;
  const found = [CAMERA];
  try {
    const little = text(tiff, 0, 2) === "II";
    const start = view.getUint32(4, little);
    for (let i = 0; i < view.getUint16(start, little); i++) {
      const entry = start + 2 + i * 12;
      const tag = view.getUint16(entry, little);
      if (tag === 0x0112) orientation = view.getUint16(entry + 8, little);
      if (tag === 0x8825) found.unshift(PLACE);
    }
  } catch {
    // A broken block goes away like any other.
  }
  return { orientation: orientation >= 1 && orientation <= 8 ? orientation : 1, found };
}
/** The smallest Exif block there is. It only holds the direction. */
const directionOnly = (orientation: number) =>
  new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]);
const EXIF_NAME = [0x45, 0x78, 0x69, 0x66, 0, 0];

function stripJpeg(bytes: Bytes, keepColor: boolean): Stripped {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Bytes[] = [];
  const removed: string[] = [];
  let [orientation, width, height, at] = [1, 0, 0, 2];
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) throw damaged();
    const marker = bytes[at + 1];
    // Any number of filling bytes may come before a marker.
    if (marker === 0xff) {
      at++;
      continue;
    }
    const length = view.getUint16(at + 2) + 2;
    if (at + length > bytes.length) throw damaged();
    const segment = bytes.subarray(at, at + length);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && !width)
      [height, width] = [view.getUint16(at + 5), view.getUint16(at + 7)];
    if (marker === 0xda) {
      const end = endOfJpeg(bytes, at + length);
      parts.push(bytes.subarray(at, end));
      // Phones hide a short video or a second photo behind the picture.
      if (bytes.subarray(end).some(Boolean)) removed.push("hidden extra data");
      break;
    }
    const isColor = marker === 0xe2 && text(segment, 4, 11) === "ICC_PROFILE";
    if (marker === 0xe1 && text(segment, 4, 4) === "Exif") {
      const exif = readExif(segment.slice(10));
      if (orientation === 1) orientation = exif.orientation;
      removed.push(...exif.found);
    } else if (marker === 0xfe) removed.push("comments");
    else if (isColor && !keepColor) removed.push("color profile");
    // 0xe0 has the print size, and 0xee says how the colors are stored. Other application blocks only describe the photo.
    else if (marker < 0xe0 || marker > 0xef || marker === 0xe0 || marker === 0xee || isColor) parts.push(segment);
    else removed.push(EDITING);
    at += length;
  }
  if (!width || parts.length < 2) throw damaged();
  const start = [new Uint8Array([0xff, 0xd8])];
  if (orientation > 1) {
    const exif = joined(EXIF_NAME, directionOnly(orientation));
    start.push(joined([0xff, 0xe1, 0, exif.length + 2], exif));
  }
  return { parts: [...start, ...parts], removed, width, height };
}
/** The picture data runs until the end marker. Inside it, 0xff is always followed by 0 or a restart mark, apart from the tables between scans. */
function endOfJpeg(bytes: Bytes, from: number): number {
  let at = from;
  while (at < bytes.length - 1) {
    at = bytes.indexOf(0xff, at);
    if (at < 0) break;
    const marker = bytes[at + 1];
    if (marker === 0xd9) return at + 2;
    if (marker === 0 || marker === 0xff || (marker >= 0xd0 && marker <= 0xd7)) at += marker === 0xff ? 1 : 2;
    else at += 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
  }
  return bytes.length;
}

/** What a PNG needs to look the same. Every other block goes. */
const PNG_KEEPS = new Set("IHDR PLTE IDAT IEND tRNS cHRM gAMA iCCP sBIT sRGB cICP mDCV cLLI bKGD hIST pHYs sPLT acTL fcTL fdAT".split(" "));
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function pngBlock(name: string, data: Uint8Array): Bytes {
  const block = joined([0, 0, 0, 0], new TextEncoder().encode(name), data, [0, 0, 0, 0]);
  const view = new DataView(block.buffer);
  let crc = 0xffffffff;
  for (const byte of block.subarray(4, -4)) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  view.setUint32(0, data.length);
  view.setUint32(block.length - 4, (crc ^ 0xffffffff) >>> 0);
  return block;
}

function stripPng(bytes: Bytes, keepColor: boolean): Stripped {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Bytes[] = [bytes.subarray(0, 8)];
  const removed: string[] = [];
  let [at, width, height, ended] = [8, 0, 0, false];
  while (at + 12 <= bytes.length && !ended) {
    const length = view.getUint32(at) + 12;
    const name = text(bytes, at + 4, 4);
    if (at + length > bytes.length) throw damaged();
    if (name === "IHDR") [width, height] = [view.getUint32(at + 8), view.getUint32(at + 12)];
    if (name === "eXIf") {
      const { orientation, found } = readExif(bytes.slice(at + 8, at + length - 4));
      removed.push(...found);
      if (orientation > 1) parts.push(pngBlock("eXIf", directionOnly(orientation)));
    } else if (name === "iCCP" && !keepColor) removed.push("color profile");
    else if (PNG_KEEPS.has(name)) parts.push(bytes.subarray(at, at + length));
    else removed.push(name === "tIME" ? "date" : /^(tEXt|zTXt|iTXt)$/.test(name) ? EDITING : "other details");
    ended = name === "IEND";
    at += length;
  }
  if (!width || !ended) throw damaged();
  if (at < bytes.length) removed.push("hidden extra data");
  return { parts, removed, width, height };
}

const WEBP_KEEPS = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF", "ICCP"]);
function stripWebp(bytes: Bytes, keepColor: boolean): Stripped {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Bytes[] = [];
  const removed: string[] = [];
  const end = Math.min(bytes.length, view.getUint32(4, true) + 8);
  let [at, width, height, orientation] = [12, 0, 0, 1];
  let header: Bytes | null = null;
  while (at + 8 <= end) {
    const name = text(bytes, at, 4);
    const size = view.getUint32(at + 4, true);
    // Every block is filled up to an even length.
    const length = 8 + size + (size % 2);
    if (at + 8 + size > bytes.length) throw damaged();
    if (name === "VP8X") {
      header = bytes.slice(at, at + length);
      const three = (from: number) => bytes[from] | (bytes[from + 1] << 8) | (bytes[from + 2] << 16);
      [width, height] = [three(at + 12) + 1, three(at + 15) + 1];
      parts.push(header);
    } else if (name === "EXIF") {
      const data = bytes.slice(at + 8, at + 8 + size);
      const exif = readExif(text(data, 0, 4) === "Exif" ? data.slice(6) : data);
      orientation = exif.orientation;
      removed.push(...exif.found);
    } else if (name === "ICCP" && !keepColor) removed.push("color profile");
    else if (WEBP_KEEPS.has(name)) {
      if (name === "VP8 " && !width) [width, height] = [view.getUint16(at + 14, true) & 0x3fff, view.getUint16(at + 16, true) & 0x3fff];
      if (name === "VP8L" && !width) {
        const bits = view.getUint32(at + 9, true);
        [width, height] = [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
      }
      parts.push(bytes.subarray(at, at + length));
    } else removed.push(EDITING);
    at += length;
  }
  if (!width) throw damaged();
  if (header) {
    // The header says which blocks follow: 0x20 is a color profile, 0x08 Exif and 0x04 XMP.
    header[8] &= keepColor ? ~0x0c : ~0x2c;
    if (orientation > 1) {
      header[8] |= 0x08;
      const data = directionOnly(orientation);
      const block = joined(new TextEncoder().encode("EXIF"), [data.length, 0, 0, 0], data);
      parts.push(block);
    }
  }
  if (end < bytes.length) removed.push("hidden extra data");
  const size = parts.reduce((sum, part) => sum + part.length, 4);
  const riff = new Uint8Array(12);
  riff.set(new TextEncoder().encode("RIFF"));
  new DataView(riff.buffer).setUint32(4, size, true);
  riff.set(new TextEncoder().encode("WEBP"), 8);
  return { parts: [riff, ...parts], removed, width, height };
}

export function strip(bytes: Bytes, type: string, keepColor: boolean): Stripped {
  const work = { "image/jpeg": stripJpeg, "image/png": stripPng, "image/webp": stripWebp }[type];
  if (!work)
    throw new ToolError("unsupported_format", "Only JPEG, PNG and WebP files can be cleaned.", {
      fix: "Turn it into one of these with the image converter, which also drops the details.",
    });
  let result: Stripped;
  try {
    result = work(bytes, keepColor);
  } catch (error) {
    // Reading past the end means that the file was cut off.
    throw error instanceof ToolError ? error : damaged();
  }
  return { ...result, removed: [...new Set(result.removed)] };
}
