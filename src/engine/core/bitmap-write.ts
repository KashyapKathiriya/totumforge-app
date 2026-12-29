/** Uncompressed pictures, which every program reads. Both take RGBA pixels. */
interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

/** 24-bit Windows bitmap. Rows run from the bottom up and are padded to four bytes. */
export function writeBmp({ width, height, data }: Pixels): Uint8Array<ArrayBuffer> {
  const stride = Math.ceil((width * 3) / 4) * 4;
  const out = new Uint8Array(54 + stride * height);
  const view = new DataView(out.buffer);
  out.set([0x42, 0x4d]);
  view.setUint32(2, out.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, stride * height, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);
  for (let y = 0; y < height; y++) {
    let at = 54 + (height - 1 - y) * stride;
    for (let x = 0, from = y * width * 4; x < width; x++, from += 4) {
      out[at++] = data[from + 2];
      out[at++] = data[from + 1];
      out[at++] = data[from];
    }
  }
  return out;
}

/** RGBA TIFF in one strip. */
export function writeTiff({ width, height, data }: Pixels): Uint8Array<ArrayBuffer> {
  const bytes = width * height * 4;
  const entries = 11;
  const directory = 8 + bytes;
  const extra = directory + 2 + entries * 12 + 4;
  const out = new Uint8Array(extra + 8);
  const view = new DataView(out.buffer);
  out.set([0x49, 0x49, 42, 0]);
  view.setUint32(4, directory, true);
  out.set(data.subarray(0, bytes), 8);
  view.setUint16(directory, entries, true);
  const SHORT = 3;
  const LONG = 4;
  // Tag, type, count, value. Tags must be in order.
  const tags: [number, number, number, number][] = [
    [256, LONG, 1, width],
    [257, LONG, 1, height],
    [258, SHORT, 4, extra],
    [259, SHORT, 1, 1],
    [262, SHORT, 1, 2],
    [273, LONG, 1, 8],
    [277, SHORT, 1, 4],
    [278, LONG, 1, height],
    [279, LONG, 1, bytes],
    [284, SHORT, 1, 1],
    [338, SHORT, 1, 2],
  ];
  tags.forEach(([tag, type, count, value], i) => {
    const at = directory + 2 + i * 12;
    view.setUint16(at, tag, true);
    view.setUint16(at + 2, type, true);
    view.setUint32(at + 4, count, true);
    view.setUint32(at + 8, value, true);
  });
  for (let i = 0; i < 4; i++) view.setUint16(extra + i * 2, 8, true);
  return out;
}
