import { distance, fromOklab, intoRange, toOklab, type Three } from "../../core/color";

export interface Swatch {
  rgb: Three;
  /** Part of the visible pixels, from 0 to 1. */
  share: number;
}

const gap = (a: Three, b: Three) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Groups the pixels into at most `wanted` colors. The same picture always gives the same colors. */
export function dominantColors(rgba: Uint8ClampedArray | Uint8Array, wanted: number): Swatch[] {
  // Counting by the top five bits of each channel leaves at most 32,768 colors to group.
  const bins = new Map<number, [number, number, number, number]>();
  let total = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const key = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
    let bin = bins.get(key);
    if (!bin) bins.set(key, (bin = [0, 0, 0, 0]));
    bin[0] += rgba[i];
    bin[1] += rgba[i + 1];
    bin[2] += rgba[i + 2];
    bin[3]++;
    total++;
  }
  if (!total) return [];
  const points = [...bins.values()].map(([r, g, b, n]) => ({ lab: toOklab([r / n / 255, g / n / 255, b / n / 255]), n }));
  points.sort((a, b) => b.n - a.n);
  // Start from the commonest color, then add whichever is both far from the others and common.
  const centers: Three[] = [points[0].lab];
  const near = points.map((p) => gap(p.lab, centers[0]));
  while (centers.length < Math.min(wanted, points.length)) {
    let best = 0;
    for (let i = 1; i < points.length; i++) if (near[i] * Math.sqrt(points[i].n) > near[best] * Math.sqrt(points[best].n)) best = i;
    if (near[best] === 0) break;
    centers.push(points[best].lab);
    points.forEach((p, i) => (near[i] = Math.min(near[i], gap(p.lab, points[best].lab))));
  }
  let sums: number[][] = [];
  for (let round = 0; round < 12; round++) {
    sums = centers.map(() => [0, 0, 0, 0]);
    for (const { lab, n } of points) {
      let best = 0;
      for (let k = 1; k < centers.length; k++) if (gap(lab, centers[k]) < gap(lab, centers[best])) best = k;
      const sum = sums[best];
      sum[0] += lab[0] * n;
      sum[1] += lab[1] * n;
      sum[2] += lab[2] * n;
      sum[3] += n;
    }
    sums.forEach((s, k) => s[3] && (centers[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]));
  }
  const found: Swatch[] = [];
  centers
    .map((lab, k) => ({ rgb: intoRange(fromOklab(lab)), share: sums[k][3] / total }))
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share)
    .forEach((s) => {
      const same = found.find((other) => distance(other.rgb, s.rgb) < 0.02);
      if (same) same.share += s.share;
      else found.push(s);
    });
  return found.sort((a, b) => b.share - a.share);
}
