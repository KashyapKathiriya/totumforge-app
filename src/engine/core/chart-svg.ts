import type { FileOutput } from "./contract";

export interface Series {
  name: string;
  /** A gap in the line is a null. */
  points: ([number, number] | null)[];
}

const COLORS = ["#1650ea", "#f2401f", "#04a47e", "#b45309", "#7c3aed", "#0c9be8"];
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const label = (value: number) =>
  Math.abs(value) >= 1e4
    ? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 }).format(value)
    : String(Number(value.toPrecision(6)));

/** Round steps of 1, 2 or 5 times a power of ten. */
export function ticks(low: number, high: number, wanted = 6): number[] {
  const raw = (high - low) / wanted;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10);
  const found: number[] = [];
  for (let i = Math.ceil(low / step); i * step <= high + step / 1e6 && found.length < 30; i++) found.push(i * step);
  return found;
}

export function lineChart(series: Series[], x: [number, number], y: [number, number], xName: string): string {
  const [width, height, left, right, top, bottom] = [800, 480, 70, 20, 20 + 20 * series.length, 46];
  const px = (v: number) => left + ((v - x[0]) / (x[1] - x[0])) * (width - left - right);
  const py = (v: number) => height - bottom - ((v - y[0]) / (y[1] - y[0])) * (height - top - bottom);
  const line = (x1: number, y1: number, x2: number, y2: number, color: string) =>
    `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}"/>`;
  const text = (tx: number, ty: number, anchor: string, value: string) =>
    `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}">${escape(value)}</text>`;
  const grid = [
    ...ticks(...x, 8).map(
      (v) => line(px(v), top, px(v), height - bottom, v ? "#e2e2e8" : "#888") + text(px(v), height - bottom + 18, "middle", label(v)),
    ),
    ...ticks(...y).map((v) => line(left, py(v), width - right, py(v), v ? "#e2e2e8" : "#888") + text(left - 8, py(v) + 4, "end", label(v))),
  ];
  // Points far outside are pulled in, and the clip hides them.
  const far = (y[1] - y[0]) * 10;
  const paths = series.map(({ points }, i) => {
    let pen = "M";
    let d = "";
    for (const point of points) {
      if (!point) pen = "M";
      else {
        d += `${pen}${px(point[0]).toFixed(1)} ${py(Math.min(y[1] + far, Math.max(y[0] - far, point[1]))).toFixed(1)}`;
        pen = "L";
      }
    }
    return `<path d="${d}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="2.2" clip-path="url(#area)"/>`;
  });
  const legend = series.map(
    ({ name }, i) =>
      `<rect x="${left}" y="${10 + i * 20}" width="14" height="4" fill="${COLORS[i % COLORS.length]}"/>` +
      text(left + 22, 17 + i * 20, "start", name.slice(0, 90)),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="sans-serif" font-size="12" fill="#222"><rect width="${width}" height="${height}" fill="#fff"/><clipPath id="area"><rect x="${left}" y="${top}" width="${width - left - right}" height="${height - top - bottom}"/></clipPath>${grid.join("")}${paths.join("")}${legend.join("")}${text((left + width - right) / 2, height - 8, "middle", xName)}</svg>`;
}

export const svgOutput = (svg: string, name: string, facts: string[]): FileOutput => ({
  kind: "file",
  file: { name, blob: new Blob([svg], { type: "image/svg+xml" }), type: "image/svg+xml" },
  facts,
});
