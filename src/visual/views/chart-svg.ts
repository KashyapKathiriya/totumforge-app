import { toNumber, type Data } from "./csv-grid";

export type ChartType = "bar" | "line" | "area" | "scatter" | "histogram";
export interface ChartSpec {
  type: ChartType;
  /** The column along the bottom. A histogram does not use it. */
  x: number;
  /** The number columns to draw. */
  y: number[];
  title: string;
  bins: number;
}
export interface Chart {
  svg: string;
  notes: string[];
}

export const WIDTH = 800;
export const HEIGHT = 480;
/** Checked for color blindness, in this fixed order. */
const COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const INK = "#191919";
const QUIET = "#666666";
const RULE = "#e3e3e3";
/** Dots that can cross each other stay readable in up to three colors. */
export const mostSeries = (type: ChartType) => (type === "scatter" ? 3 : type === "histogram" ? 1 : COLORS.length);
const MOST_ROWS: Record<ChartType, number> = { bar: 100, line: 2000, area: 2000, scatter: 5000, histogram: 50_000 };

const escape = (text: string) =>
  text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const short = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);
const n = (value: number) => Number(value.toFixed(2));
const full = (value: number) => Number(value.toPrecision(12)).toLocaleString("en", { maximumFractionDigits: 10 });
const axisNumber = (value: number) =>
  Math.abs(value) >= 10_000 ? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 }).format(value) : full(value);

/** Round steps of 1, 2 or 5 that cover the values. */
export function ticks(low: number, high: number, about = 5): number[] {
  if (low === high) [low, high] = low === 0 ? [0, 1] : [low - Math.abs(low) / 2, high + Math.abs(high) / 2];
  const raw = (high - low) / about;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * ([1, 2, 5].find((m) => raw <= m * power) ?? 10);
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

const range = (values: number[]) => values.reduce(([low, high], v) => [Math.min(low, v), Math.max(high, v)], [Infinity, -Infinity]);

/** Counts of values in bins of equal width. */
export function histogram(values: number[], wanted: number): { from: number; to: number; count: number }[] {
  const [low, high] = range(values);
  // Sturges' rule when no number of bins is given.
  const bins = low === high ? 1 : Math.min(100, wanted > 0 ? Math.round(wanted) : Math.ceil(Math.log2(values.length)) + 1);
  const width = (high - low) / bins || 1;
  const counts = Array<number>(bins).fill(0);
  for (const value of values) counts[Math.min(bins - 1, Math.floor((value - low) / width))]++;
  return counts.map((count, i) => ({ from: low + i * width, to: low + (i + 1) * width, count }));
}

/** A bar with rounded corners at the data end only. */
function barPath(x: number, width: number, base: number, end: number) {
  const r = Math.min(4, width / 2, Math.abs(end - base));
  const s = end < base ? 1 : -1;
  return `M${n(x)} ${n(base)}V${n(end + s * r)}Q${n(x)} ${n(end)} ${n(x + r)} ${n(end)}H${n(x + width - r)}Q${n(x + width)} ${n(end)} ${n(x + width)} ${n(end + s * r)}V${n(base)}Z`;
}

/** Draws a table as an SVG chart. Throws a plain message when it cannot. */
export function drawChart({ header, rows }: Data, spec: ChartSpec): Chart {
  const { type } = spec;
  const notes: string[] = [];
  const picked = spec.y.filter((column) => column >= 0 && column < header.length);
  if (!picked.length) throw new Error("Choose a column of numbers to draw.");
  const columns = picked.slice(0, mostSeries(type));
  if (columns.length < picked.length) notes.push(`This chart shows ${columns.length} of the ${picked.length} chosen columns.`);
  if (!rows.length) throw new Error("The table has headings but no rows.");
  if (rows.length > MOST_ROWS[type]) notes.push(`Only the first ${MOST_ROWS[type].toLocaleString("en")} rows are drawn.`);
  const data = rows.slice(0, MOST_ROWS[type]);
  let skipped = 0;
  const read = (cell: string) => {
    const value = toNumber(cell);
    if (value === null && cell.trim()) skipped++;
    return value;
  };
  const series = columns.map((column) => ({ name: header[column] || `Column ${column + 1}`, values: data.map((row) => read(row[column])) }));
  const present = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  if (!present.length) throw new Error("The chosen columns hold no numbers.");
  if (present.some((v) => Math.abs(v) > 1e15)) throw new Error("Numbers above a thousand million million cannot be drawn.");

  let labels = data.map((row) => row[spec.x] ?? "");
  let xs: (number | null)[] = [];
  const bins = type === "histogram" ? histogram(present, spec.bins) : [];
  let yTicks: number[];
  if (type === "histogram") yTicks = ticks(0, range(bins.map((b) => b.count))[1]);
  else {
    let [low, high] = range(present);
    // Bars and areas measure from zero. Lines and dots may start higher.
    if (type === "bar" || type === "area") [low, high] = [Math.min(0, low), Math.max(0, high)];
    yTicks = ticks(low, high);
  }
  const [yLow, yHigh] = [yTicks[0], yTicks[yTicks.length - 1]];

  const legend = series.length > 1;
  const left = 24 + Math.max(...yTicks.map((t) => axisNumber(t).length)) * 7;
  // Under the title there is a line for the legend, or for the name of the values.
  const top = 20 + (spec.title ? 28 : 0) + 24;
  const right = WIDTH - 24;
  const bottom = HEIGHT - 56;
  const y = (v: number) => bottom - ((v - yLow) / (yHigh - yLow)) * (bottom - top);
  const out: string[] = [];
  const text = (x: number, at: number, value: string, anchor = "middle", more = `fill="${QUIET}"`) =>
    out.push(`<text x="${n(x)}" y="${n(at)}" text-anchor="${anchor}" ${more}>${escape(value)}</text>`);

  for (const tick of yTicks) {
    out.push(`<path d="M${left} ${n(y(tick))}H${right}" stroke="${tick === 0 ? "#b5b5b5" : RULE}"/>`);
    text(left - 8, y(tick) + 4, axisNumber(tick), "end");
  }
  if (spec.title) text(16, 30, short(spec.title, 80), "start", `fill="${INK}" font-size="17" font-weight="600"`);
  if (legend) {
    let at = 16;
    const most = Math.floor((WIDTH - 32) / series.length / 7) - 4;
    series.forEach((s, i) => {
      const name = short(s.name, Math.max(3, Math.min(24, most)));
      out.push(`<rect x="${n(at)}" y="${top - 30}" width="10" height="10" rx="2" fill="${COLORS[i]}"/>`);
      text(at + 15, top - 21, name, "start", `fill="${INK}"`);
      at += 30 + name.length * 7;
    });
  }
  const mark = (value: string) => `<title>${escape(value)}</title>`;
  let xName = header[spec.x] ?? "";
  let yName = legend ? "" : series[0].name;

  if (type === "histogram") {
    const step = (right - left) / bins.length;
    bins.forEach((bin, i) => {
      const gap = step > 4 ? 2 : 0;
      out.push(
        `<path d="${barPath(left + i * step + gap / 2, step - gap, y(0), y(bin.count))}" fill="${COLORS[0]}">${mark(`${full(bin.from)} to ${full(bin.to)}: ${bin.count}`)}</path>`,
      );
    });
    const every = Math.ceil((bins.length + 1) / 9);
    for (let i = 0; i <= bins.length; i += every) text(left + i * step, bottom + 18, axisNumber(i < bins.length ? bins[i].from : bins[i - 1].to));
    [xName, yName] = [series[0].name, "Count"];
  } else if (type === "scatter") {
    xs = data.map((row) => read(row[spec.x] ?? ""));
    const found = xs.filter((v): v is number => v !== null);
    if (!found.length) throw new Error("A scatter chart needs numbers in the bottom column.");
    if (found.some((v) => Math.abs(v) > 1e15)) throw new Error("Numbers above a thousand million million cannot be drawn.");
    const xTicks = ticks(...(range(found) as [number, number]), 7);
    const x = (v: number) => left + ((v - xTicks[0]) / (xTicks[xTicks.length - 1] - xTicks[0])) * (right - left);
    for (const tick of xTicks) text(x(tick), bottom + 18, axisNumber(tick));
    series.forEach((s, i) =>
      s.values.forEach((value, row) => {
        const at = xs[row];
        if (value === null || at === null) return;
        out.push(
          `<circle cx="${n(x(at))}" cy="${n(y(value))}" r="4.5" fill="${COLORS[i]}" stroke="#fff" stroke-width="1.5">${mark(`${s.name}: ${full(at)}, ${full(value)}`)}</circle>`,
        );
      }),
    );
  } else {
    labels = labels.map((label) => label.trim());
    const step = (right - left) / labels.length;
    const center = (i: number) => left + (i + 0.5) * step;
    const every = Math.max(1, Math.ceil(labels.length / Math.floor((right - left) / 60)));
    const room = Math.max(3, Math.floor((step * every) / 7));
    for (let i = 0; i < labels.length; i += every) text(center(i), bottom + 18, short(labels[i], room));
    if (type === "bar") {
      const width = Math.min(24, (step * 0.8) / series.length - (series.length > 1 ? 2 : 0));
      const thick = Math.max(1, width);
      const gap = width >= 2 && series.length > 1 ? 2 : 0;
      const group = series.length * thick + (series.length - 1) * gap;
      series.forEach((s, i) =>
        s.values.forEach((value, row) => {
          if (value === null) return;
          const x = center(row) - group / 2 + i * (thick + gap);
          out.push(`<path d="${barPath(x, thick, y(0), y(value))}" fill="${COLORS[i]}">${mark(`${labels[row]}, ${s.name}: ${full(value)}`)}</path>`);
        }),
      );
    } else {
      series.forEach((s, i) => {
        // A blank cell breaks the line.
        const runs: [number, number][][] = [[]];
        s.values.forEach((value, row) => {
          if (value === null) runs.push([]);
          else runs[runs.length - 1].push([center(row), y(value)]);
        });
        for (const points of runs.filter((run) => run.length)) {
          const line = points.map(([px, py]) => `${n(px)} ${n(py)}`).join("L");
          if (type === "area")
            out.push(
              `<path d="M${n(points[0][0])} ${n(y(0))}L${line}L${n(points[points.length - 1][0])} ${n(y(0))}Z" fill="${COLORS[i]}" fill-opacity="0.12"/>`,
            );
          out.push(`<path d="M${line}" fill="none" stroke="${COLORS[i]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
        }
        s.values.forEach((value, row) => {
          if (value === null) return;
          const alone = s.values[row - 1] == null && s.values[row + 1] == null;
          // With many points the dots only show on hover, and lone points always show.
          const visible = alone || labels.length <= 40;
          out.push(
            `<circle cx="${n(center(row))}" cy="${n(y(value))}" r="4" fill="${COLORS[i]}"${visible ? "" : ' fill-opacity="0"'}>${mark(`${labels[row]}, ${s.name}: ${full(value)}`)}</circle>`,
          );
        });
      });
    }
  }
  if (xName) text((left + right) / 2, HEIGHT - 16, short(xName, 60));
  if (yName) text(left - 8, top - 8, short(yName, 30), "start");
  if (skipped) notes.push(`${skipped} cells that are not numbers were left out.`);

  const about = `${spec.title || `${type} chart`}: ${series.map((s) => s.name).join(", ")}`;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escape(about)}" font-family="system-ui, sans-serif" font-size="12"><rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>${out.join("")}</svg>`,
    notes,
  };
}
