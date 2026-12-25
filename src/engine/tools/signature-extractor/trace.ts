/** Finds ink on paper and traces its outline. */

/** The paper brightness around each pixel: the average of a large square, which evens out shadows. */
function paper(light: Float32Array, width: number, height: number, radius: number): Float32Array {
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += light[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
    }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [left, top] = [Math.max(0, x - radius), Math.max(0, y - radius)];
      const [right, bottom] = [Math.min(width, x + radius + 1), Math.min(height, y + radius + 1)];
      const sum =
        sums[bottom * (width + 1) + right] - sums[top * (width + 1) + right] - sums[bottom * (width + 1) + left] + sums[top * (width + 1) + left];
      out[y * width + x] = sum / ((right - left) * (bottom - top));
    }
  return out;
}

/** How much each pixel is ink: how far it is darker than the paper around it, from 0 to 1. */
export function inkMap(data: Uint8ClampedArray, width: number, height: number): Float32Array {
  const light = new Float32Array(width * height);
  for (let i = 0; i < light.length; i++) {
    const at = i * 4;
    const alpha = data[at + 3] / 255;
    light[i] = (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2]) * alpha + 255 * (1 - alpha);
  }
  const around = paper(light, width, height, Math.max(8, Math.round(Math.max(width, height) / 12)));
  return light.map((value, i) => Math.max(0, (around[i] - value) / Math.max(1, around[i])));
}

/** Alpha from 0 to 255, with a soft edge around the threshold. */
export const inkAlpha = (ink: number, threshold: number) => Math.round(255 * Math.min(1, Math.max(0, (ink - threshold * 0.7) / (threshold * 0.6))));

export function inkBounds(ink: Float32Array, width: number, threshold: number) {
  let [left, top, right, bottom] = [Infinity, Infinity, -1, -1];
  for (let i = 0; i < ink.length; i++) {
    if (ink[i] <= threshold) continue;
    const [x, y] = [i % width, Math.floor(i / width)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

type Point = [number, number];

/** Drops points that lie almost on a straight line between their neighbors (Ramer, Douglas and Peucker). */
function simplify(points: Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    const [ax, ay] = points[first];
    const [dx, dy] = [points[last][0] - ax, points[last][1] - ay];
    const length = Math.hypot(dx, dy);
    let [far, at] = [tolerance, -1];
    for (let i = first + 1; i < last; i++) {
      const [px, py] = [points[i][0] - ax, points[i][1] - ay];
      const distance = length ? Math.abs(px * dy - py * dx) / length : Math.hypot(px, py);
      if (distance > far) [far, at] = [distance, i];
    }
    if (at >= 0) {
      keep[at] = 1;
      stack.push([first, at], [at, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Outlines of everything above the threshold, as an SVG path, by marching squares. */
export function outlinePath(ink: Float32Array, width: number, height: number, threshold: number): string {
  // A ring of empty pixels around the picture closes every outline.
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : ink[y * width + x]);
  const points = new Map<string, Point>();
  const next = new Map<string, string>();
  /** The point where the outline crosses the edge between two neighbor pixels. */
  const cross = (x1: number, y1: number, x2: number, y2: number) => {
    const key = `${x1},${y1},${x2},${y2}`;
    if (!points.has(key)) {
      const [a, b] = [at(x1, y1), at(x2, y2)];
      const t = (threshold - a) / (b - a);
      points.set(key, [x1 + (x2 - x1) * t + 0.5, y1 + (y2 - y1) * t + 0.5]);
    }
    return key;
  };
  for (let y = -1; y < height; y++)
    for (let x = -1; x < width; x++) {
      const corners = [at(x, y) > threshold, at(x + 1, y) > threshold, at(x + 1, y + 1) > threshold, at(x, y + 1) > threshold];
      const inside = corners.filter(Boolean).length;
      if (inside === 0 || inside === 4) continue;
      const edges = [
        () => cross(x, y, x + 1, y),
        () => cross(x + 1, y, x + 1, y + 1),
        () => cross(x, y + 1, x + 1, y + 1),
        () => cross(x, y, x, y + 1),
      ];
      // Going clockwise, a line starts where the edge leaves the ink and ends where it comes back.
      for (let side = 0; side < 4; side++) {
        if (!corners[side] || corners[(side + 1) % 4]) continue;
        let end = (side + 1) % 4;
        while (!(!corners[end] && corners[(end + 1) % 4])) end = (end + 1) % 4;
        next.set(edges[side](), edges[end]());
      }
    }

  const round = (n: number) => Math.round(n * 10) / 10;
  let path = "";
  for (const start of next.keys()) {
    const ring: Point[] = [];
    for (let key: string | undefined = start; key && next.has(key);) {
      ring.push(points.get(key)!);
      const following: string = next.get(key)!;
      next.delete(key);
      key = following;
    }
    if (ring.length < 3) continue;
    ring.push(ring[0]);
    // The ring is split at the far side, because its two ends are the same point.
    const half = Math.floor(ring.length / 2);
    const short = [...simplify(ring.slice(0, half + 1), 0.4), ...simplify(ring.slice(half), 0.4).slice(1, -1)];
    path += `M${short.map(([px, py]) => `${round(px)} ${round(py)}`).join("L")}Z`;
  }
  return path;
}
