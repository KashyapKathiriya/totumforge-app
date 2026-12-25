/** A small GIF89a writer: one palette for each frame (median cut) and LZW. */

/** Up to `limit` colors that stand for the pixels, and the index of each pixel. Alpha is ignored. */
export function quantize(rgba: Uint8ClampedArray | Uint8Array, limit: number, dither: boolean, width: number) {
  // Colors are counted on a 5-bit grid, which keeps the work small for any picture.
  const counts = new Uint32Array(32768);
  for (let i = 0; i < rgba.length; i += 4) counts[((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3)]++;
  const used: number[] = [];
  counts.forEach((n, key) => n && used.push(key));
  const part = (key: number, c: number) => (key >> (10 - 5 * c)) & 31;
  const boxes = [used];
  const spread = (box: number[]) => {
    let widest = 0;
    let channel = 0;
    let total = 0;
    for (let c = 0; c < 3; c++) {
      let low = 31;
      let high = 0;
      for (const key of box) {
        low = Math.min(low, part(key, c));
        high = Math.max(high, part(key, c));
      }
      if (high - low > widest) [widest, channel] = [high - low, c];
    }
    for (const key of box) total += counts[key];
    return { channel, score: box.length > 1 ? widest * Math.sqrt(total) : 0, total };
  };
  const stats = [spread(used)];
  while (boxes.length < limit) {
    let at = 0;
    stats.forEach((s, i) => s.score > stats[at].score && (at = i));
    if (!stats[at].score) break;
    const { channel, total } = stats[at];
    const sorted = boxes[at].sort((a, b) => part(a, channel) - part(b, channel));
    let seen = 0;
    let split = 1;
    for (; split < sorted.length - 1; split++) {
      seen += counts[sorted[split - 1]];
      if (seen >= total / 2) break;
    }
    boxes[at] = sorted.slice(0, split);
    boxes.push(sorted.slice(split));
    stats[at] = spread(boxes[at]);
    stats.push(spread(boxes[boxes.length - 1]));
  }
  const palette = new Uint8Array(boxes.length * 3);
  boxes.forEach((box, i) => {
    const sum = [0, 0, 0];
    let total = 0;
    for (const key of box) {
      total += counts[key];
      for (let c = 0; c < 3; c++) sum[c] += part(key, c) * counts[key];
    }
    for (let c = 0; c < 3; c++) palette[i * 3 + c] = Math.round(((sum[c] / total) * 255) / 31);
  });
  const nearest = new Int16Array(32768).fill(-1);
  const find = (r: number, g: number, b: number) => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    if (nearest[key] >= 0) return nearest[key];
    let best = 0;
    let distance = Infinity;
    for (let i = 0; i < boxes.length; i++) {
      const d = (palette[i * 3] - r) ** 2 + (palette[i * 3 + 1] - g) ** 2 + (palette[i * 3 + 2] - b) ** 2;
      if (d < distance) [distance, best] = [d, i];
    }
    return (nearest[key] = best);
  };
  const pixels = new Uint8Array(rgba.length / 4);
  // Floyd-Steinberg spreads the error of each pixel onto its neighbors.
  let row = new Float32Array((width + 2) * 3);
  let next = new Float32Array((width + 2) * 3);
  const color = [0, 0, 0];
  for (let p = 0; p < pixels.length; p++) {
    const x = p % width;
    if (dither && x === 0 && p) {
      [row, next] = [next, row];
      next.fill(0);
    }
    for (let c = 0; c < 3; c++) color[c] = Math.max(0, Math.min(255, Math.round(rgba[p * 4 + c] + (dither ? row[(x + 1) * 3 + c] : 0))));
    const index = find(color[0], color[1], color[2]);
    pixels[p] = index;
    if (dither)
      for (let c = 0; c < 3; c++) {
        const error = color[c] - palette[index * 3 + c];
        row[(x + 2) * 3 + c] += (error * 7) / 16;
        next[x * 3 + c] += (error * 3) / 16;
        next[(x + 1) * 3 + c] += (error * 5) / 16;
        next[(x + 2) * 3 + c] += error / 16;
      }
  }
  return { palette, pixels };
}

/** GIF's variable-width LZW, returned as raw code bytes. */
export function lzw(pixels: Uint8Array, minimum: number): number[] {
  const clear = 1 << minimum;
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  let width = minimum + 1;
  let next = clear + 2;
  const table = new Map<number, number>();
  const write = (code: number) => {
    buffer |= code << bits;
    bits += width;
    while (bits >= 8) {
      out.push(buffer & 255);
      buffer >>>= 8;
      bits -= 8;
    }
  };
  write(clear);
  let current = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = (current << 8) | pixels[i];
    const known = table.get(key);
    if (known !== undefined) {
      current = known;
      continue;
    }
    write(current);
    if (next === 4096) {
      write(clear);
      table.clear();
      next = clear + 2;
      width = minimum + 1;
    } else {
      // The reader learns each entry one code later, so the width grows one step after the table does.
      if (next >= 1 << width) width++;
      table.set(key, next++);
    }
    current = pixels[i];
  }
  write(current);
  write(clear + 1);
  if (bits) out.push(buffer & 255);
  return out;
}

export interface GifOptions {
  width: number;
  height: number;
  colors: number;
  dither: boolean;
  loop: boolean;
}
/** Add frames one at a time, so that the pictures need not all be held at once. */
export function gifWriter({ width, height, colors, dither, loop }: GifOptions) {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const le = (n: number) => [n & 255, n >> 8];
  const header = [..."GIF89a"].map((c) => c.charCodeAt(0));
  header.push(...le(width), ...le(height), 0, 0, 0);
  if (loop) header.push(0x21, 0xff, 11, ...[..."NETSCAPE2.0"].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  chunks.push(new Uint8Array(header));
  return {
    /** `delay` is in hundredths of a second. */
    add(rgba: Uint8ClampedArray | Uint8Array, delay: number) {
      const { palette, pixels } = quantize(rgba, colors, dither, width);
      let bits = 1;
      while (1 << bits < palette.length / 3) bits++;
      const table = new Uint8Array(3 << bits);
      table.set(palette);
      const minimum = Math.max(2, bits);
      const data = lzw(pixels, minimum);
      const frame = [0x21, 0xf9, 4, 4, ...le(delay), 0, 0, 0x2c, 0, 0, 0, 0, ...le(width), ...le(height), 0x80 | (bits - 1), ...table, minimum];
      for (let i = 0; i < data.length; i += 255) {
        const part = data.slice(i, i + 255);
        frame.push(part.length, ...part);
      }
      frame.push(0);
      chunks.push(new Uint8Array(frame));
    },
    finish: () => new Blob([...chunks, new Uint8Array([0x3b])], { type: "image/gif" }),
  };
}
