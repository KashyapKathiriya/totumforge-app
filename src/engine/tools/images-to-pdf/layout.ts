import type { Matrix } from "../../core/pdf-tools";

/** The turn a camera noted in a JPEG, from 1 to 8. */
export function orientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1];
    if (marker === 0xda) break;
    const length = view.getUint16(at + 2);
    if (marker === 0xe1 && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === "Exif" && at + 18 <= bytes.length) {
      const tiff = at + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const start = tiff + view.getUint32(tiff + 4, little);
      if (start + 2 > bytes.length) break;
      const entries = view.getUint16(start, little);
      for (let i = 0; i < entries && start + 14 + i * 12 <= bytes.length; i++) {
        const entry = start + 2 + i * 12;
        if (view.getUint16(entry, little) !== 0x0112) continue;
        const value = view.getUint16(entry + 8, little);
        return value >= 1 && value <= 8 ? value : 1;
      }
    }
    at += 2 + length;
  }
  return 1;
}

/** How each turn places the stored picture inside a square of side 1. */
const TURNS: Matrix[] = [
  [1, 0, 0, 1, 0, 0],
  [-1, 0, 0, 1, 1, 0],
  [-1, 0, 0, -1, 1, 1],
  [1, 0, 0, -1, 0, 1],
  [0, -1, -1, 0, 1, 1],
  [0, -1, 1, 0, 0, 1],
  [0, 1, 1, 0, 0, 0],
  [0, 1, -1, 0, 1, 0],
];

/** The matrix that draws a picture into a box, the right way up. */
export function imageMatrix(turn: number, x: number, y: number, width: number, height: number): Matrix {
  const [a, b, c, d, e, f] = TURNS[turn - 1];
  return [width * a, height * b, width * c, height * d, x + width * e, y + height * f];
}
