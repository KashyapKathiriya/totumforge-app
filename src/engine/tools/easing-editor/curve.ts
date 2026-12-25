/** Sampled curves, and the shortest linear() that follows them. */
export type Point = [number, number];

/** Ramer, Douglas and Peucker, measuring the error in progress only, which is what the eye sees. */
export function simplify(points: Point[], tolerance: number): Point[] {
  const [first, last] = [points[0], points[points.length - 1]];
  let worst = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const line = first[1] + ((last[1] - first[1]) * (points[i][0] - first[0])) / (last[0] - first[0] || 1);
    const off = Math.abs(points[i][1] - line);
    if (off > worst) [worst, at] = [off, i];
  }
  if (worst <= tolerance) return [first, last];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}

/** Points along a cubic-bezier, which CSS gives in terms of a hidden parameter. */
export const bezierPoints = (x1: number, y1: number, x2: number, y2: number, n = 200): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const at = (a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    return [at(x1, x2), at(y1, y2)];
  });

/** A spring pulled from 0 toward 1, starting at rest. */
export function spring(mass: number, stiffness: number, damping: number) {
  const w = Math.sqrt(stiffness / mass);
  const z = damping / (2 * Math.sqrt(stiffness * mass));
  return (t: number): number => {
    if (Math.abs(z - 1) < 1e-6) return 1 - Math.exp(-w * t) * (1 + w * t);
    if (z < 1) {
      const wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
    }
    const root = Math.sqrt(z * z - 1);
    const [r1, r2] = [-w * (z - root), -w * (z + root)];
    return 1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2);
  };
}
