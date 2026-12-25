/** The geometry and SVG of the whiteboard. */
export type Point = [number, number];
export interface Shape {
  id: string;
  type: "rect" | "ellipse" | "diamond" | "connector" | "pen" | "text";
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  /** Empty for none. */
  fill: string;
  points?: Point[];
  /** The shapes a connector is tied to. */
  from?: string;
  to?: string;
}

const COLOR = /^#[\da-f]{6}$/i;
const isPoint = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
/** Saved shapes are checked, because their values are written into markup. */
export const clean = (s: Record<string, unknown>) =>
  typeof s.id === "string" &&
  ["rect", "ellipse", "diamond", "connector", "pen", "text"].includes(s.type as string) &&
  [s.x, s.y, s.w, s.h].every(Number.isFinite) &&
  typeof s.text === "string" &&
  COLOR.test(String(s.color)) &&
  (s.fill === "" || COLOR.test(String(s.fill))) &&
  (s.points === undefined ? s.type !== "pen" && s.type !== "connector" : Array.isArray(s.points) && s.points.length > 0 && s.points.every(isPoint));

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Where a line from the middle of a shape toward `toward` leaves it. */
function edge(shape: Shape, toward: Point): Point {
  const [cx, cy] = [shape.x + shape.w / 2, shape.y + shape.h / 2];
  const [dx, dy] = [toward[0] - cx, toward[1] - cy];
  if (!dx && !dy) return [cx, cy];
  const [a, b] = [Math.abs(dx) / (shape.w / 2 || 1), Math.abs(dy) / (shape.h / 2 || 1)];
  const scale = 1 / (shape.type === "ellipse" ? Math.hypot(a, b) : shape.type === "diamond" ? a + b : Math.max(a, b));
  return [cx + dx * Math.min(1, scale), cy + dy * Math.min(1, scale)];
}

function ends(shape: Shape, all: Shape[]): [Point, Point] {
  const [from, to] = [all.find((s) => s.id === shape.from), all.find((s) => s.id === shape.to)];
  const middle = (s: Shape): Point => [s.x + s.w / 2, s.y + s.h / 2];
  const a = from ? middle(from) : shape.points![0];
  const b = to ? middle(to) : shape.points![shape.points!.length - 1];
  return [from ? edge(from, b) : a, to ? edge(to, a) : b];
}

export function bounds(shape: Shape, all: Shape[]) {
  const points = shape.type === "connector" ? ends(shape, all) : shape.type === "pen" ? shape.points! : null;
  if (!points) {
    const w = shape.type === "text" ? Math.max(shape.w, shape.text.length * 11) : shape.w;
    return { x: shape.x, y: shape.y, w, h: shape.h };
  }
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function distance([px, py]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length)) : 0;
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
}

/** The top shape under a point. */
export function shapeAt(all: Shape[], at: Point): Shape | undefined {
  return all.findLast((shape) => {
    if (shape.type === "connector" || shape.type === "pen") {
      const points = shape.type === "connector" ? ends(shape, all) : shape.points!;
      return points.some((point, i) => distance(at, points[Math.max(0, i - 1)], point) < 8);
    }
    const box = bounds(shape, all);
    return at[0] >= box.x && at[0] <= box.x + box.w && at[1] >= box.y && at[1] <= box.y + box.h;
  });
}

export function shapeSvg(shape: Shape, all: Shape[]): string {
  const { x, y, w, h, color } = shape;
  const paint = `fill="${shape.fill || "none"}" stroke="${color}" stroke-width="2.5"`;
  const words = (tx: number, ty: number, anchor: string, fill: string) =>
    shape.text
      ? `<text x="${tx}" y="${ty}" text-anchor="${anchor}" dominant-baseline="central" font-family="sans-serif" font-size="20" fill="${fill}">${escape(shape.text)}</text>`
      : "";
  const middle = () => words(x + w / 2, y + h / 2, "middle", color);
  if (shape.type === "rect") return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" ${paint}/>${middle()}`;
  if (shape.type === "ellipse") return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${paint}/>${middle()}`;
  if (shape.type === "diamond")
    return `<path d="M${x + w / 2} ${y}L${x + w} ${y + h / 2}L${x + w / 2} ${y + h}L${x} ${y + h / 2}Z" ${paint}/>${middle()}`;
  if (shape.type === "text") return words(x, y + h / 2, "start", color);
  const line = `fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;
  if (shape.type === "pen") return `<path d="M${shape.points!.join("L")}${shape.points!.length === 1 ? "h0.1" : ""}" ${line}/>`;
  const [a, b] = ends(shape, all);
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const head = [angle - 0.45, angle + 0.45].map((t) => `${(b[0] - 14 * Math.cos(t)).toFixed(1)} ${(b[1] - 14 * Math.sin(t)).toFixed(1)}`);
  return `<path d="M${a.join(" ")}L${b.join(" ")}M${head[0]}L${b.join(" ")}L${head[1]}" ${line}/>${words((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 14, "middle", color)}`;
}

/** The whole drawing as a file, cut to its contents. */
export function boardSvg(all: Shape[]) {
  const boxes = all.map((shape) => bounds(shape, all));
  const x = Math.floor(Math.min(...boxes.map((b) => b.x)) - 24);
  const y = Math.floor(Math.min(...boxes.map((b) => b.y)) - 36);
  const width = Math.ceil(Math.max(...boxes.map((b) => b.x + b.w)) + 24 - x);
  const height = Math.ceil(Math.max(...boxes.map((b) => b.y + b.h)) + 36 - y);
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#fff"/>${all.map((s) => shapeSvg(s, all)).join("")}</svg>`;
  return { markup, width, height };
}
