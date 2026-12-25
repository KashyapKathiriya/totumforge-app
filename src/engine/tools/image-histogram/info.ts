/** What the file's header says about how the pixels are stored. */
export interface Header {
  format: string;
  width?: number;
  height?: number;
  /** Bits per channel. */
  depth?: number;
  color?: string;
  extra?: string;
}

export function readHeader(bytes: Uint8Array): Header | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));
  if (bytes.length >= 29 && text(1, 3) === "PNG" && text(12, 4) === "IHDR") {
    const type = bytes[25];
    const names: Record<number, string> = {
      0: "Grayscale, 1 channel",
      2: "RGB, 3 channels",
      3: "Palette, 1 channel of color numbers",
      4: "Grayscale with alpha, 2 channels",
      6: "RGB with alpha, 4 channels",
    };
    return {
      format: "PNG",
      width: view.getUint32(16),
      height: view.getUint32(20),
      depth: bytes[24],
      color: names[type],
      extra: bytes[28] ? "Interlaced" : "",
    };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // Walks the segments to the frame header.
    for (let at = 2; at + 9 < bytes.length;) {
      if (bytes[at] !== 0xff) break;
      const marker = bytes[at + 1];
      if (marker === 0xff) {
        at++;
        continue;
      }
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        const channels = bytes[at + 9];
        return {
          format: "JPEG",
          width: view.getUint16(at + 7),
          height: view.getUint16(at + 5),
          depth: bytes[at + 4],
          color: channels === 1 ? "Grayscale, 1 channel" : channels === 3 ? "Color, 3 channels" : `${channels} channels`,
          extra: [0xc2, 0xc6, 0xca, 0xce].includes(marker) ? "Progressive" : "",
        };
      }
      at += marker >= 0xd0 && marker <= 0xd9 ? 2 : 2 + view.getUint16(at + 2);
    }
    return { format: "JPEG" };
  }
  if (bytes.length >= 13 && text(0, 4) === "GIF8")
    return { format: "GIF", width: view.getUint16(6, true), height: view.getUint16(8, true), depth: 8, color: "Palette of up to 256 colors" };
  if (bytes.length >= 30 && text(0, 2) === "BM") {
    const bits = view.getUint16(28, true);
    return { format: "BMP", width: view.getInt32(18, true), height: Math.abs(view.getInt32(22, true)), color: `${bits} bits per pixel` };
  }
  if (bytes.length >= 30 && text(0, 4) === "RIFF" && text(8, 4) === "WEBP") {
    const kind = text(12, 4);
    const three = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
    if (kind === "VP8X")
      return { format: "WebP", width: three(24) + 1, height: three(27) + 1, depth: 8, color: bytes[20] & 0x10 ? "RGB with alpha" : "RGB" };
    if (kind === "VP8 ")
      return {
        format: "WebP",
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
        depth: 8,
        color: "RGB",
        extra: "Lossy",
      };
    const bits = view.getUint32(21, true);
    return {
      format: "WebP",
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
      depth: 8,
      color: "RGB, may have alpha",
      extra: "Lossless",
    };
  }
  return null;
}

export interface Stats {
  /** 256 counts each for red, green, blue and brightness. */
  histograms: number[][];
  pixels: number;
  seeThrough: number;
  colors: number;
  /** True when the count of colors stopped early. */
  more: boolean;
}

export function measure(data: ArrayLike<number>): Stats {
  const histograms = Array.from({ length: 4 }, () => new Array<number>(256).fill(0));
  const colors = new Set<number>();
  let seeThrough = 0;
  let more = false;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 255) seeThrough++;
    if (!data[i + 3]) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    histograms[0][r]++;
    histograms[1][g]++;
    histograms[2][b]++;
    histograms[3][Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)]++;
    if (colors.size < 1_000_000) colors.add((r << 16) | (g << 8) | b);
    else more = true;
  }
  return { histograms, pixels: data.length / 4, seeThrough, colors: colors.size, more };
}

export function summary(counts: number[]) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const mean = counts.reduce((sum, n, v) => sum + n * v, 0) / total;
  const spread = Math.sqrt(counts.reduce((sum, n, v) => sum + n * (v - mean) ** 2, 0) / total);
  let seen = 0;
  const median = counts.findIndex((n) => (seen += n) >= total / 2);
  return {
    mean,
    spread,
    median,
    min: counts.findIndex(Boolean),
    max: counts.findLastIndex(Boolean),
    black: counts[0] / total,
    white: counts[255] / total,
  };
}

/** A small chart made of block characters, darkest on the left. */
export function sparkline(counts: number[], bars = 32): string {
  const each = 256 / bars;
  const sums = Array.from({ length: bars }, (_, i) => counts.slice(i * each, (i + 1) * each).reduce((a, b) => a + b, 0));
  const top = Math.max(...sums, 1);
  return sums.map((n) => (n ? "▁▂▃▄▅▆▇█"[Math.min(7, Math.floor((n / top) * 8))] : " ")).join("");
}

export const aspect = (width: number, height: number) => {
  let [a, b] = [width, height];
  while (b) [a, b] = [b, a % b];
  const [x, y] = [width / a, height / a];
  return x <= 50 && y <= 50 ? `${x}:${y}` : `${(width / height).toFixed(2)}:1`;
};
