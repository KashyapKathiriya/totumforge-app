export interface Replace {
  from: [number, number, number];
  /** Null makes the pixels see-through. */
  to: [number, number, number] | null;
  /** 0 to 100. */
  tolerance: number;
  /** 0 to 100, the width of the fade past the tolerance. */
  softness: number;
  /** Keeps lighter and darker shades as lighter and darker shades of the new color. */
  shading: boolean;
  /** Only the area that touches this pixel. */
  seed?: number;
}

/** Distance from 0 to 100, weighted towards what eyes notice. */
const distance = (data: Uint8ClampedArray, i: number, [r, g, b]: [number, number, number]) =>
  Math.sqrt((2 * (data[i] - r) ** 2 + 4 * (data[i + 1] - g) ** 2 + 3 * (data[i + 2] - b) ** 2) / 9) / 2.55;

/** Changes the pixels in place and says how many were touched. */
export function replaceColor(data: Uint8ClampedArray, width: number, height: number, job: Replace): number {
  const { from, to, tolerance, softness, shading, seed } = job;
  const limit = tolerance + softness / 2;
  const strength = (p: number) => {
    const d = distance(data, p * 4, from);
    if (d <= tolerance) return 1;
    return d < limit ? (limit - d) / (limit - tolerance) : 0;
  };
  let changed = 0;
  const apply = (p: number, amount: number) => {
    const i = p * 4;
    if (!data[i + 3]) return;
    changed++;
    if (!to) {
      data[i + 3] *= 1 - amount;
      return;
    }
    const shade = shading ? 0.2126 * (data[i] - from[0]) + 0.7152 * (data[i + 1] - from[1]) + 0.0722 * (data[i + 2] - from[2]) : 0;
    for (let c = 0; c < 3; c++) data[i + c] += (Math.min(255, Math.max(0, to[c] + shade)) - data[i + c]) * amount;
  };
  if (seed === undefined) {
    for (let p = 0; p < width * height; p++) {
      const amount = strength(p);
      if (amount) apply(p, amount);
    }
    return changed;
  }
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let size = 0;
  const visit = (p: number) => {
    if (seen[p]) return;
    seen[p] = 1;
    stack[size++] = p;
  };
  visit(seed);
  while (size) {
    const p = stack[--size];
    const amount = strength(p);
    if (!amount) continue;
    apply(p, amount);
    const x = p % width;
    if (x > 0) visit(p - 1);
    if (x < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < width * (height - 1)) visit(p + width);
  }
  return changed;
}
