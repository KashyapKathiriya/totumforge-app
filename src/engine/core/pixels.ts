/** Plain work on RGBA pixels, which behaves the same in every browser. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Turns an area into squares of one color each. */
export function pixelate(data: Uint8ClampedArray, stride: number, { x, y, width, height }: Area, size: number) {
  for (let top = y; top < y + height; top += size)
    for (let left = x; left < x + width; left += size) {
      const right = Math.min(left + size, x + width);
      const bottom = Math.min(top + size, y + height);
      const sum = [0, 0, 0, 0];
      for (let row = top; row < bottom; row++)
        for (let at = (row * stride + left) * 4; at < (row * stride + right) * 4; at += 4) for (let c = 0; c < 4; c++) sum[c] += data[at + c];
      const n = (right - left) * (bottom - top);
      for (let row = top; row < bottom; row++)
        for (let at = (row * stride + left) * 4; at < (row * stride + right) * 4; at += 4) for (let c = 0; c < 4; c++) data[at + c] = sum[c] / n;
    }
}

/** Three passes of a box blur look like a Gaussian blur. Only pixels inside the area are read or changed. */
export function boxBlur(data: Uint8ClampedArray, stride: number, { x, y, width, height }: Area, radius: number) {
  const line = new Float64Array(Math.max(width, height) * 4);
  const pass = (start: number, step: number, length: number) => {
    for (let i = 0; i < length; i++) for (let c = 0; c < 4; c++) line[i * 4 + c] = data[start + i * step + c];
    const clamp = (i: number) => Math.min(length - 1, Math.max(0, i));
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += line[clamp(i) * 4 + c];
      for (let i = 0; i < length; i++) {
        data[start + i * step + c] = sum / (radius * 2 + 1);
        sum += line[clamp(i + radius + 1) * 4 + c] - line[clamp(i - radius) * 4 + c];
      }
    }
  };
  for (let n = 0; n < 3; n++) {
    for (let row = y; row < y + height; row++) pass((row * stride + x) * 4, 4, width);
    for (let column = x; column < x + width; column++) pass((y * stride + column) * 4, stride * 4, height);
  }
}
