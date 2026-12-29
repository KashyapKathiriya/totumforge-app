/** A flowchart: shapes joined by arrows, with how they are sized, laid out, routed and drawn. */
import dagre from "@dagrejs/dagre";
import { xmlText } from "../core/xml-text";
import { roughly, type Measure } from "./layout";

export const SHAPES = [
  { id: "process", name: "Step" },
  { id: "terminal", name: "Start or end" },
  { id: "decision", name: "Decision" },
  { id: "data", name: "Input or output" },
  { id: "database", name: "Database" },
  { id: "document", name: "Document" },
  { id: "subprocess", name: "Sub-process" },
  { id: "circle", name: "Connector" },
  { id: "hexagon", name: "Preparation" },
] as const;
export type Shape = (typeof SHAPES)[number]["id"];

/** Tints that read in both themes and keep dark text legible on paper. */
export const TINTS = [
  { id: "blue", name: "Blue", hex: "#2f6fb5" },
  { id: "green", name: "Green", hex: "#177a5b" },
  { id: "amber", name: "Amber", hex: "#a66a00" },
  { id: "red", name: "Red", hex: "#b4453c" },
  { id: "purple", name: "Purple", hex: "#7a55a8" },
] as const;
export type Tint = (typeof TINTS)[number]["id"];

export interface Step {
  id: string;
  text: string;
  shape: Shape;
  /** The top left corner. */
  x: number;
  y: number;
  tint?: Tint;
}
export interface Arrow {
  id: string;
  from: string;
  to: string;
  label: string;
  dashed?: boolean;
}
export type Direction = "TB" | "LR";
export interface Flow {
  direction: Direction;
  steps: Step[];
  arrows: Arrow[];
}

export const MOST_STEPS = 1000;
export const MOST_ARROWS = 2000;
export const MOST_LABEL = 300;

export const newId = (prefix = "s") => `${prefix}${Math.random().toString(36).slice(2, 8)}`;

/** Checks data from outside, such as a saved file. Null when it is no flowchart. */
export function cleanFlow(value: unknown): Flow | null {
  const from = value as Partial<Flow> | null;
  if (!from || !Array.isArray(from.steps) || !Array.isArray(from.arrows)) return null;
  const ids = new Set<string>();
  const number = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(-1e6, Math.min(1e6, n)) : 0);
  const words = (text: unknown) => (typeof text === "string" ? text.slice(0, MOST_LABEL) : "");
  const steps: Step[] = [];
  for (const step of from.steps.slice(0, MOST_STEPS)) {
    if (!step || typeof step.id !== "string" || ids.has(step.id)) continue;
    ids.add(step.id);
    const shape = SHAPES.some((one) => one.id === step.shape) ? step.shape : "process";
    const clean: Step = { id: step.id, text: words(step.text), shape, x: number(step.x), y: number(step.y) };
    if (TINTS.some((one) => one.id === step.tint)) clean.tint = step.tint;
    steps.push(clean);
  }
  const taken = new Set<string>();
  const arrows: Arrow[] = [];
  for (const arrow of from.arrows.slice(0, MOST_ARROWS)) {
    if (!arrow || !ids.has(arrow.from) || !ids.has(arrow.to)) continue;
    let id = typeof arrow.id === "string" ? arrow.id : newId("a");
    while (taken.has(id)) id = newId("a");
    taken.add(id);
    arrows.push({ id, from: arrow.from, to: arrow.to, label: words(arrow.label), ...(arrow.dashed ? { dashed: true } : {}) });
  }
  return { direction: from.direction === "LR" ? "LR" : "TB", steps, arrows };
}

export const FONT = 14;
export const LINE_HEIGHT = 19;
const WRAP = 180;

function wrap(text: string, measure: Measure): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (measure(longer, FONT) <= WRAP) {
        line = longer;
        continue;
      }
      if (line) out.push(line);
      line = "";
      for (const char of word) {
        if (measure(line + char, FONT) > WRAP) {
          out.push(line);
          line = "";
        }
        line += char;
      }
    }
    out.push(line);
  }
  return out;
}

export interface Sized extends Step {
  width: number;
  height: number;
  lines: string[];
}

export function sizeOf(step: Step, measure: Measure = roughly): Sized {
  const lines = wrap(step.text, measure);
  const textWidth = Math.ceil(Math.max(0, ...lines.map((line) => measure(line, FONT))));
  const textHeight = lines.length * LINE_HEIGHT;
  let width = Math.max(120, textWidth + 32);
  let height = Math.max(48, textHeight + 24);
  if (step.shape === "decision") [width, height] = [Math.max(130, textWidth * 1.4 + 40), Math.max(80, textHeight * 1.6 + 40)];
  else if (step.shape === "circle") width = height = Math.max(64, textWidth + 24, textHeight + 24);
  else if (step.shape === "data" || step.shape === "hexagon" || step.shape === "subprocess") width += 24;
  else if (step.shape === "database") height += 16;
  else if (step.shape === "document") height += 10;
  return { ...step, lines, width: Math.round(width), height: Math.round(height) };
}

const SKEW = 16;

/** The outline of a shape, from its own top left corner. Some shapes have a second line drawn inside. */
export function shapePath(shape: Shape, w: number, h: number): { outline: string; inner?: string } {
  const box = (r: number) => `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
  switch (shape) {
    case "terminal": {
      const r = Math.min(h, w) / 2;
      return { outline: `M${r} 0H${w - r}A${r} ${h / 2} 0 0 1 ${w - r} ${h}H${r}A${r} ${h / 2} 0 0 1 ${r} 0Z` };
    }
    case "decision":
      return { outline: `M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z` };
    case "data":
      return { outline: `M${SKEW} 0H${w}L${w - SKEW} ${h}H0Z` };
    case "hexagon":
      return { outline: `M${SKEW} 0H${w - SKEW}L${w} ${h / 2}L${w - SKEW} ${h}H${SKEW}L0 ${h / 2}Z` };
    case "circle":
      return { outline: `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 0 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 0 0 ${h / 2}Z` };
    case "database":
      return { outline: `M0 8A${w / 2} 8 0 0 1 ${w} 8V${h - 8}A${w / 2} 8 0 0 1 0 ${h - 8}Z`, inner: `M0 8A${w / 2} 8 0 0 0 ${w} 8` };
    case "document":
      return { outline: `M0 0H${w}V${h - 8}C${w * 0.75} ${h - 20} ${w * 0.55} ${h - 8} ${w / 2} ${h - 8}C${w * 0.3} ${h + 4} ${w * 0.15} ${h} 0 ${h - 6}Z` };
    case "subprocess":
      return { outline: box(4), inner: `M10 0V${h}M${w - 10} 0V${h}` };
    default:
      return { outline: box(6) };
  }
}

type Side = "top" | "right" | "bottom" | "left";
const OUT: Record<Side, [number, number]> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };

function port(step: Sized, side: Side): [number, number] {
  const inset = step.shape === "data" ? SKEW / 2 : 0;
  if (side === "top") return [step.x + step.width / 2, step.y];
  if (side === "bottom") return [step.x + step.width / 2, step.y + step.height - (step.shape === "document" ? 8 : 0)];
  return [side === "left" ? step.x + inset : step.x + step.width - inset, step.y + step.height / 2];
}

/** The curve of an arrow between two shapes, and where its label goes. */
export function route(a: Sized, b: Sized, direction: Direction): { path: string; x: number; y: number } {
  const below = b.y - (a.y + a.height);
  const above = a.y - (b.y + b.height);
  const right = b.x - (a.x + a.width);
  const left = a.x - (b.x + b.width);
  let sides: [Side, Side];
  if (a.id === b.id) sides = ["right", "top"];
  // Arrows that go back against the flow swing round the side, clear of the ones that go forward.
  else if (direction === "TB" && above > 0) sides = ["right", "right"];
  else if (direction === "LR" && left > 0) sides = ["bottom", "bottom"];
  else if (direction === "TB") sides = below >= 16 ? ["bottom", "top"] : right >= left ? ["right", "left"] : ["left", "right"];
  else sides = right >= 16 ? ["right", "left"] : below >= above ? ["bottom", "top"] : ["top", "bottom"];
  const [x1, y1] = port(a, sides[0]);
  const [x2, y2] = port(b, sides[1]);
  const reach = a.id === b.id || sides[0] === sides[1] ? 60 : Math.max(24, Math.min(120, Math.hypot(x2 - x1, y2 - y1) / 2.5));
  const c1 = [x1 + OUT[sides[0]][0] * reach, y1 + OUT[sides[0]][1] * reach];
  const c2 = [x2 + OUT[sides[1]][0] * reach, y2 + OUT[sides[1]][1] * reach];
  const n = (v: number) => Math.round(v * 10) / 10;
  return {
    path: `M${n(x1)} ${n(y1)}C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(x2)} ${n(y2)}`,
    x: (x1 + 3 * c1[0] + 3 * c2[0] + x2) / 8,
    y: (y1 + 3 * c1[1] + 3 * c2[1] + y2) / 8,
  };
}

/** Lays the whole chart out in ranks along its direction. */
export function tidy(flow: Flow, measure: Measure = roughly): Flow {
  const graph = new dagre.graphlib.Graph({ multigraph: true });
  graph.setGraph({ rankdir: flow.direction, nodesep: 48, ranksep: 64, marginx: 0, marginy: 0 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const step of flow.steps) {
    const { width, height } = sizeOf(step, measure);
    graph.setNode(step.id, { width, height });
  }
  for (const arrow of flow.arrows) graph.setEdge(arrow.from, arrow.to, arrow.label ? { width: measure(arrow.label, 12) + 12, height: 20, labelpos: "c" } : {}, arrow.id);
  dagre.layout(graph);
  return {
    ...flow,
    steps: flow.steps.map((step) => {
      const at = graph.node(step.id) as { x: number; y: number; width: number; height: number };
      return { ...step, x: Math.round(at.x - at.width / 2), y: Math.round(at.y - at.height / 2) };
    }),
  };
}

/**
 * Places a chart that came without positions, such as from text. Steps already on the drawing stay put,
 * and new ones go where the layout would put them relative to a neighbour that stayed.
 */
export function keepPlaces(next: Flow, before: Flow, measure: Measure = roughly): Flow {
  const known = new Map(before.steps.map((step) => [step.id, step]));
  if (!next.steps.some((step) => known.has(step.id))) return tidy(next, measure);
  const laid = next.steps.every((step) => known.has(step.id)) ? null : new Map(tidy(next, measure).steps.map((step) => [step.id, step]));
  const placed = new Map<string, Step>();
  for (const step of next.steps) {
    const old = known.get(step.id);
    if (old) placed.set(step.id, { ...step, x: old.x, y: old.y });
  }
  for (const step of next.steps) {
    if (placed.has(step.id)) continue;
    const ideal = laid!.get(step.id)!;
    const arrow = next.arrows.find((one) => (one.to === step.id && placed.has(one.from)) || (one.from === step.id && placed.has(one.to)));
    const near = arrow && placed.get(arrow.to === step.id ? arrow.from : arrow.to);
    const base = near && laid!.get(near.id)!;
    let { x, y } = near && base ? { x: near.x + ideal.x - base.x, y: near.y + ideal.y - base.y } : ideal;
    // Never right on top of another.
    while ([...placed.values()].some((other) => Math.abs(other.x - x) < 40 && Math.abs(other.y - y) < 40)) {
      x += 48;
      y += 48;
    }
    placed.set(step.id, { ...step, x, y });
  }
  return { ...next, steps: next.steps.map((step) => placed.get(step.id)!) };
}

/** The chart as a standalone picture, on white paper. */
export function flowSvg(flow: Flow, measure: Measure = roughly): string {
  const sized = new Map(flow.steps.map((step) => [step.id, sizeOf(step, measure)]));
  const boxes = [...sized.values()];
  const routes = flow.arrows.map((arrow) => ({ arrow, ...route(sized.get(arrow.from)!, sized.get(arrow.to)!, flow.direction) }));
  // Curves can bulge past the shapes, so their control points count too.
  const points = [...boxes.flatMap((b) => [b.x, b.y, b.x + b.width, b.y + b.height]), ...routes.flatMap((r) => r.path.match(/-?[\d.]+/g)!.map(Number))];
  const xs = points.filter((_, i) => i % 2 === 0);
  const ys = points.filter((_, i) => i % 2 === 1);
  const pad = 24;
  const left = Math.min(0, ...(xs.length ? [Math.min(...xs)] : [])) - pad;
  const top = Math.min(0, ...(ys.length ? [Math.min(...ys)] : [])) - pad;
  const width = Math.ceil(Math.max(1, ...xs) - left + pad);
  const height = Math.ceil(Math.max(1, ...ys) - top + pad);
  const words = (lines: string[], x: number, y: number) =>
    lines.map((line, i) => `<text x="${x}" y="${y + (i - (lines.length - 1) / 2) * LINE_HEIGHT + 5}">${xmlText(line)}</text>`).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}" font-family="system-ui, sans-serif" font-size="${FONT}" text-anchor="middle">`,
    `<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#51606b"/></marker></defs>`,
    `<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#fff"/>`,
    ...routes.map((r) => `<path d="${r.path}" fill="none" stroke="#51606b" stroke-width="1.5"${r.arrow.dashed ? ' stroke-dasharray="6 5"' : ""} marker-end="url(#tip)"/>`),
    ...boxes.map((box) => {
      const { outline, inner } = shapePath(box.shape, box.width, box.height);
      const color = TINTS.find((one) => one.id === box.tint)?.hex;
      const stroke = color ?? "#33434d";
      return (
        `<g transform="translate(${box.x} ${box.y})"><path d="${outline}" fill="#fff" stroke="${stroke}" stroke-width="1.5"/>` +
        (color ? `<path d="${outline}" fill="${color}" fill-opacity="0.12"/>` : "") +
        (inner ? `<path d="${inner}" fill="none" stroke="${stroke}" stroke-width="1.5"/>` : "") +
        `<g fill="#14212a">${words(box.lines, box.width / 2, box.height / 2 + (box.shape === "database" ? 6 : 0))}</g></g>`
      );
    }),
    ...routes
      .filter((r) => r.arrow.label)
      .map((r) => {
        const w = Math.ceil(measure(r.arrow.label, 12)) + 10;
        return `<rect x="${r.x - w / 2}" y="${r.y - 10}" width="${w}" height="20" rx="4" fill="#fff"/><text x="${r.x}" y="${r.y + 4}" font-size="12" fill="#33434d">${xmlText(r.arrow.label)}</text>`;
      }),
    "</svg>",
  ].join("");
}
