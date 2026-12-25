/** Reads and writes animated GIF files (GIF89a). */
import { ToolError } from "./contract";
import { buildPalette, nearestColor } from "./quantize";

/** One whole picture of the animation, as it looks on screen. */
export interface GifFrame {
  data: Uint8ClampedArray;
  /** Milliseconds. */
  delay: number;
}
export interface Gif {
  width: number;
  height: number;
  frames: GifFrame[];
  /** How many times it plays. 0 means forever. */
  plays: number;
}

/** Width × height × frames that fit in memory. */
export const MAX_GIF_PIXELS = 80_000_000;

const broken = (name: string, why: string) =>
  new ToolError("invalid_input", `${name} is not a readable GIF: ${why}.`, { fix: "Export the animation again, or try another file." });

export const gifTooLarge = (name: string) =>
  new ToolError("too_large", `${name} is too long and large to edit at once.`, {
    fix: "Use a smaller size or fewer frames. Width × height × frames may be up to 80 million.",
  });

function unpack(bytes: Uint8Array, minSize: number, pixels: Uint8Array) {
  const clear = 1 << minSize;
  const prefix = new Int16Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  let size = minSize + 1;
  let next = clear + 2;
  let previous = -1;
  let first = 0;
  let bits = 0;
  let held = 0;
  let out = 0;
  for (let at = 0; at < bytes.length || held >= size;) {
    while (held < size && at < bytes.length) {
      bits |= bytes[at++] << held;
      held += 8;
    }
    if (held < size) break;
    let code = bits & ((1 << size) - 1);
    bits >>>= size;
    held -= size;
    if (code === clear) {
      size = minSize + 1;
      next = clear + 2;
      previous = -1;
      continue;
    }
    if (code === clear + 1) break;
    if (previous < 0) {
      if (code >= clear) return;
      if (out < pixels.length) pixels[out++] = code;
      previous = first = code;
      continue;
    }
    const incoming = code;
    let top = 0;
    if (code >= next) {
      if (code > next) return;
      stack[top++] = first;
      code = previous;
    }
    while (code >= clear) {
      stack[top++] = suffix[code];
      code = prefix[code];
    }
    first = code;
    stack[top++] = first;
    while (top && out < pixels.length) pixels[out++] = stack[--top];
    if (next < 4096) {
      prefix[next] = previous;
      suffix[next++] = first;
      if (next === 1 << size && size < 12) size++;
    }
    previous = incoming;
  }
}

export function decodeGif(bytes: Uint8Array, name = "The file"): Gif {
  const head = String.fromCharCode(...bytes.subarray(0, 6));
  if (head !== "GIF87a" && head !== "GIF89a") throw broken(name, "it does not start like a GIF");
  const word = (at: number) => bytes[at] | (bytes[at + 1] << 8);
  const width = word(6);
  const height = word(8);
  if (!width || !height) throw broken(name, "it has no size");
  if (width * height > MAX_GIF_PIXELS) throw gifTooLarge(name);
  let at = 13;
  const table = (flags: number) => {
    const length = 3 * (2 << (flags & 7));
    const colors = bytes.subarray(at, at + length);
    at += length;
    return colors;
  };
  const global = bytes[10] & 0x80 ? table(bytes[10]) : null;
  const blocks = () => {
    const parts: Uint8Array[] = [];
    while (at < bytes.length && bytes[at]) {
      parts.push(bytes.subarray(at + 1, at + 1 + bytes[at]));
      at += bytes[at] + 1;
    }
    at++;
    const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let offset = 0;
    for (const p of parts) {
      all.set(p, offset);
      offset += p.length;
    }
    return all;
  };

  const screen = new Uint8ClampedArray(width * height * 4);
  const frames: GifFrame[] = [];
  let plays = 1;
  let delay = 0;
  let disposal = 0;
  let clearIndex = -1;
  while (at < bytes.length) {
    const marker = bytes[at++];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[at++];
      const app = label === 0xff ? String.fromCharCode(...bytes.subarray(at + 1, at + 12)) : "";
      const data = blocks();
      if (label === 0xf9 && data.length >= 4) {
        disposal = (data[0] >> 2) & 7;
        delay = (data[1] | (data[2] << 8)) * 10;
        clearIndex = data[0] & 1 ? data[3] : -1;
      } else if (app === "NETSCAPE2.0" && data.length >= 14 && data[11] === 1) {
        const repeats = data[12] | (data[13] << 8);
        plays = repeats ? repeats + 1 : 0;
      }
      continue;
    }
    if (marker !== 0x2c) throw broken(name, "it has an unknown block");
    const [left, top, w, h, flags] = [word(at), word(at + 2), word(at + 4), word(at + 6), bytes[at + 8]];
    at += 9;
    const colors = flags & 0x80 ? table(flags) : global;
    const minSize = bytes[at++];
    if (!colors || minSize < 1 || minSize > 8) throw broken(name, "a frame cannot be read");
    if (w * h > MAX_GIF_PIXELS || width * height * (frames.length + 1) > MAX_GIF_PIXELS) throw gifTooLarge(name);
    // A file cut short keeps the frames that are complete.
    const pixels = new Uint8Array(w * h).fill(clearIndex < 0 ? 0 : clearIndex);
    unpack(blocks(), minSize, pixels);
    const before = disposal === 3 ? screen.slice() : null;
    const rows: number[] = [];
    if (flags & 0x40) {
      for (const [start, step] of [
        [0, 8],
        [4, 8],
        [2, 4],
        [1, 2],
      ])
        for (let y = start; y < h; y += step) rows.push(y);
    }
    for (let line = 0; line < h; line++) {
      const y = top + (rows.length ? rows[line] : line);
      if (y >= height) continue;
      for (let x = 0; x < w && left + x < width; x++) {
        const index = pixels[line * w + x];
        if (index === clearIndex) continue;
        const to = (y * width + left + x) * 4;
        screen[to] = colors[index * 3];
        screen[to + 1] = colors[index * 3 + 1];
        screen[to + 2] = colors[index * 3 + 2];
        screen[to + 3] = 255;
      }
    }
    frames.push({ data: screen.slice(), delay });
    if (disposal === 2)
      for (let y = top; y < Math.min(height, top + h); y++) screen.fill(0, (y * width + left) * 4, (y * width + Math.min(width, left + w)) * 4);
    else if (before) screen.set(before);
    delay = 0;
    disposal = 0;
    clearIndex = -1;
  }
  if (!frames.length) throw broken(name, "it holds no pictures");
  return { width, height, frames, plays };
}

function pack(pixels: Uint8Array, minSize: number, push: (byte: number) => void) {
  const clear = 1 << minSize;
  let size = minSize + 1;
  let next = clear + 2;
  const codes = new Map<number, number>();
  const block: number[] = [];
  let bits = 0;
  let held = 0;
  const flush = () => {
    if (!block.length) return;
    push(block.length);
    block.forEach(push);
    block.length = 0;
  };
  const byte = (value: number) => {
    block.push(value);
    if (block.length === 255) flush();
  };
  const emit = (code: number) => {
    bits |= code << held;
    held += size;
    while (held >= 8) {
      byte(bits & 255);
      bits >>>= 8;
      held -= 8;
    }
  };
  push(minSize);
  emit(clear);
  let current = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const value = pixels[i];
    const key = (current << 8) | value;
    const code = codes.get(key);
    if (code !== undefined) {
      current = code;
      continue;
    }
    emit(current);
    if (next < 4096) {
      codes.set(key, next++);
      if (next > 1 << size && size < 12) size++;
    } else {
      emit(clear);
      codes.clear();
      size = minSize + 1;
      next = clear + 2;
    }
    current = value;
  }
  emit(current);
  emit(clear + 1);
  if (held) byte(bits & 255);
  flush();
  push(0);
}

/** Turns every pixel into a palette index, with the error spread to neighbours when dithering. */
function toIndexes(data: Uint8ClampedArray, width: number, palette: [number, number, number][], clear: number, dither: boolean) {
  const nearest = nearestColor(palette);
  const out = new Uint8Array(data.length / 4);
  const work = dither ? Float32Array.from(data) : data;
  const height = out.length / width;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (data[i * 4 + 3] < 128) {
        out[i] = clear;
        continue;
      }
      const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
      const [r, g, b] = [clamp(work[i * 4]), clamp(work[i * 4 + 1]), clamp(work[i * 4 + 2])];
      const index = nearest(r, g, b);
      out[i] = index;
      if (!dither) continue;
      const wrong = [r - palette[index][0], g - palette[index][1], b - palette[index][2]];
      for (const [dx, dy, share] of [
        [1, 0, 7],
        [-1, 1, 3],
        [0, 1, 5],
        [1, 1, 1],
      ]) {
        if (x + dx < 0 || x + dx >= width || y + dy >= height) continue;
        for (let c = 0; c < 3; c++) work[((y + dy) * width + x + dx) * 4 + c] += (wrong[c] * share) / 16;
      }
    }
  return out;
}

export function encodeGif(gif: Gif, options: { colors?: number; dither?: boolean; signal?: AbortSignal } = {}): Uint8Array<ArrayBuffer> {
  const { width, height, frames, plays } = gif;
  if (width > 65535 || height > 65535) throw gifTooLarge("The animation");
  const seeThrough = frames.some(({ data }) => {
    for (let i = 3; i < data.length; i += 4) if (data[i] < 128) return true;
    return false;
  });
  // One index is kept for "see-through" or "same as before".
  const palette = buildPalette(
    frames.map((f) => f.data),
    Math.min(255, Math.max(2, options.colors ?? 255)),
  );
  if (!palette.length) palette.push([0, 0, 0]);
  const clear = palette.length;
  const bits = Math.max(1, Math.ceil(Math.log2(clear + 1)));

  let out = new Uint8Array(1 << 16);
  let length = 0;
  const push = (byte: number) => {
    if (length === out.length) {
      const larger = new Uint8Array(out.length * 2);
      larger.set(out);
      out = larger;
    }
    out[length++] = byte;
  };
  const word = (value: number) => {
    push(value & 255);
    push(value >> 8);
  };
  const text = (value: string) => [...value].forEach((c) => push(c.charCodeAt(0)));
  text("GIF89a");
  word(width);
  word(height);
  push(0x80 | 0x70 | (bits - 1));
  push(0);
  push(0);
  for (let i = 0; i < 1 << bits; i++) (palette[i] ?? [0, 0, 0]).forEach(push);
  if (plays !== 1 && frames.length > 1) {
    push(0x21);
    push(0xff);
    push(11);
    text("NETSCAPE2.0");
    push(3);
    push(1);
    word(plays ? plays - 1 : 0);
    push(0);
  }

  let shown: Uint8Array | null = null;
  for (const frame of frames) {
    options.signal?.throwIfAborted();
    const indexes = toIndexes(frame.data, width, palette, clear, Boolean(options.dither));
    let [left, top, right, bottom] = [0, 0, width, height];
    let patch = indexes;
    // Without see-through areas, only the part that changed has to be stored.
    if (!seeThrough && shown) {
      [left, top, right, bottom] = [width, height, 0, 0];
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
          if (indexes[y * width + x] !== shown[y * width + x]) {
            if (x < left) left = x;
            if (x >= right) right = x + 1;
            if (y < top) top = y;
            bottom = y + 1;
          }
      if (!right) [left, top, right, bottom] = [0, 0, 1, 1];
      patch = new Uint8Array((right - left) * (bottom - top));
      for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
          const i = y * width + x;
          patch[(y - top) * (right - left) + x - left] = indexes[i] === shown[i] ? clear : indexes[i];
        }
    }
    shown = indexes;
    push(0x21);
    push(0xf9);
    push(4);
    // Disposal: see-through animations clear each frame, others draw on top.
    push(((seeThrough ? 2 : 1) << 2) | 1);
    word(Math.min(65535, Math.max(2, Math.round(frame.delay / 10))));
    push(clear);
    push(0);
    push(0x2c);
    word(left);
    word(top);
    word(right - left);
    word(bottom - top);
    push(0);
    pack(patch, Math.max(2, bits), push);
  }
  push(0x3b);
  return out.slice(0, length);
}
