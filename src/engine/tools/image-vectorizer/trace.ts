/** Turns a picture with few colors into filled shapes. */
import { buildPalette, nearestColor, type Rgb } from "../../core/quantize";
import { ToolError } from "../../core/contract";

export type Point = [number, number];

const CLEAR = 255;

/** Joins areas smaller than `smallest` pixels to the neighbour they touch most. */
function despeckle(labels: Uint8Array, width: number, height: number, smallest: number) {
  if (smallest < 2) return;
  const seen = new Uint8Array(labels.length);
  const members = new Int32Array(labels.length);
  const border = new Int32Array(256);
  for (let start = 0; start < labels.length; start++) {
    if (seen[start]) continue;
    const label = labels[start];
    let size = 0;
    members[size++] = start;
    seen[start] = 1;
    border.fill(0);
    for (let next = 0; next < size; next++) {
      const p = members[next];
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q < 0 || q >= labels.length) continue;
        if (labels[q] !== label) border[labels[q]]++;
        else if (!seen[q]) {
          seen[q] = 1;
          members[size++] = q;
        }
      }
    }
    if (size >= smallest) continue;
    let best = -1;
    for (let i = 0; i < 256; i++) if (border[i] && (best < 0 || border[i] > border[best])) best = i;
    if (best >= 0) for (let i = 0; i < size; i++) labels[members[i]] = best;
  }
}

/** The closed outlines of a mask, along pixel edges, with the inside on the right of the walk. */
export function outlines(inside: (x: number, y: number) => boolean, width: number, height: number): Point[][] {
  const across = width + 1;
  // Each corner can start up to two edges. Bits: right, down, left, up.
  const edges = new Uint8Array(across * (height + 1));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue;
      if (y === 0 || !inside(x, y - 1)) edges[y * across + x] |= 1;
      if (x === width - 1 || !inside(x + 1, y)) edges[y * across + x + 1] |= 2;
      if (y === height - 1 || !inside(x, y + 1)) edges[(y + 1) * across + x + 1] |= 4;
      if (x === 0 || !inside(x - 1, y)) edges[(y + 1) * across + x] |= 8;
    }
  const step = [1, across, -1, -across];
  const loops: Point[][] = [];
  for (let start = 0; start < edges.length; start++) {
    while (edges[start]) {
      const points: Point[] = [];
      let at = start;
      let way = 31 - Math.clz32(edges[start] & -edges[start]);
      do {
        edges[at] &= ~(1 << way);
        points.push([at % across, Math.floor(at / across)]);
        at += step[way];
        // Turns right first, so shapes that touch at a corner stay apart.
        way = [1, 0, 3].map((turn) => (way + turn) % 4).find((d) => edges[at] & (1 << d)) ?? -1;
      } while (way >= 0);
      loops.push(points);
    }
  }
  return loops;
}

/** Ramer-Douglas-Peucker on an open line. */
function simplify(points: Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = points[a];
    const [dx, dy] = [points[b][0] - ax, points[b][1] - ay];
    const length = Math.hypot(dx, dy);
    let far = 0;
    let index = 0;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [points[i][0] - ax, points[i][1] - ay];
      const d = length ? Math.abs(px * dy - py * dx) / length : Math.hypot(px, py);
      if (d > far) [far, index] = [d, i];
    }
    if (far > tolerance) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const num = (n: number) => String(Math.round(n * 10) / 10);

/** Path data for one closed outline. `smoothing` from 0 (pixel edges) to 100 (round). */
export function outlinePath(loop: Point[], smoothing: number): string {
  if (!smoothing) {
    // Only the corners are needed.
    const corners = loop.filter((p, i) => {
      const [a, b] = [loop[(i + loop.length - 1) % loop.length], loop[(i + 1) % loop.length]];
      return (a[0] - p[0]) * (b[1] - p[1]) !== (a[1] - p[1]) * (b[0] - p[0]);
    });
    return `M${corners.map((p) => p.join(" ")).join("L")}Z`;
  }
  // The middle of each edge cuts the stair steps into slopes.
  const middles: Point[] = loop.map((p, i) => {
    const q = loop[(i + 1) % loop.length];
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  });
  // A closed line is simplified as two halves, split at the point farthest from the start.
  let half = 0;
  let far = -1;
  middles.forEach(([x, y], i) => {
    const d = (x - middles[0][0]) ** 2 + (y - middles[0][1]) ** 2;
    if (d > far) [far, half] = [d, i];
  });
  const tolerance = 0.45 + smoothing / 90;
  const points = [
    ...simplify(middles.slice(0, half + 1), tolerance).slice(0, -1),
    ...simplify([...middles.slice(half), middles[0]], tolerance).slice(0, -1),
  ];
  if (points.length < 3) return `M${middles.map((p) => `${num(p[0])} ${num(p[1])}`).join("L")}Z`;
  // Corners are rounded over a short reach, so long sides stay straight. Sharp corners stay sharp.
  const reach = 1 + smoothing / 6;
  const sharpest = (Math.PI * (40 + smoothing * 0.35)) / 180;
  const xy = (p: Point) => `${num(p[0])} ${num(p[1])}`;
  const toward = (p: Point, q: Point): Point => {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const share = length ? Math.min(0.5, reach / length) : 0;
    return [p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share];
  };
  const n = points.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const [a, p, b] = [points[(i + n - 1) % n], points[i], points[(i + 1) % n]];
    const [ux, uy, vx, vy] = [p[0] - a[0], p[1] - a[1], b[0] - p[0], b[1] - p[1]];
    const sharp = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) > sharpest && Math.min(Math.hypot(ux, uy), Math.hypot(vx, vy)) > 3;
    const enter = sharp ? p : toward(p, a);
    d += `${i ? "L" : "M"}${xy(enter)}`;
    if (!sharp) d += `Q${xy(p)} ${xy(toward(p, b))}`;
  }
  return `${d}Z`;
}

export interface Trace {
  mode: "color" | "bw";
  colors: number;
  /** Areas with fewer pixels are dropped. */
  smallest: number;
  smoothing: number;
  threshold: number;
}

export function traceSvg(data: ArrayLike<number>, width: number, height: number, job: Trace, scale = 1) {
  const palette: Rgb[] =
    job.mode === "bw"
      ? [
          [0, 0, 0],
          [255, 255, 255],
        ]
      : buildPalette([data], job.colors);
  if (!palette.length) throw new ToolError("invalid_input", "The picture is fully see-through.", { fix: "Choose a picture with visible colors." });
  const nearest = nearestColor(palette);
  const labels = new Uint8Array(width * height);
  for (let p = 0; p < labels.length; p++) {
    const i = p * 4;
    if (data[i + 3] < 128) labels[p] = CLEAR;
    else if (job.mode === "bw") labels[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] < job.threshold ? 0 : 1;
    else labels[p] = nearest(data[i], data[i + 1], data[i + 2]);
  }
  despeckle(labels, width, height, job.smallest);

  const areas = new Array<number>(palette.length).fill(0);
  for (const label of labels) if (label !== CLEAR) areas[label]++;
  // Largest first. Each shape also covers those drawn after it, so no gaps show between them.
  const order = areas
    .map((_, i) => i)
    .filter((i) => areas[i])
    .sort((a, b) => areas[b] - areas[a]);
  // In black and white, the white stays empty.
  const drawn = job.mode === "bw" ? order.filter((i) => i === 0) : order;
  const rank = new Int16Array(256).fill(-1);
  order.forEach((label, i) => (rank[label] = i));
  let points = 0;
  const paths = drawn.map((label) => {
    const from = rank[label];
    const loops = outlines((x, y) => (job.mode === "bw" ? labels[y * width + x] === label : rank[labels[y * width + x]] >= from), width, height);
    points += loops.reduce((sum, loop) => sum + loop.length, 0);
    if (points > 3_000_000)
      throw new ToolError("too_large", "The picture has too much fine detail to trace.", { fix: "Lower the detail or use fewer colors." });
    const hex = `#${palette[label].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    return `<path fill="${hex}" d="${loops.map((loop) => outlinePath(loop, job.smoothing)).join("")}"/>`;
  });
  const size = `width="${Math.round(width * scale)}" height="${Math.round(height * scale)}"`;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${width} ${height}">\n${paths.join("\n")}\n</svg>\n`,
    colors: paths.length,
  };
}
