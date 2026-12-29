/** Where each topic sits: the root in the middle, its branches to the right and left. */
import { xmlText } from "../core/xml-text";
import type { Topic } from "./tree";

export interface Box {
  id: string;
  lines: string[];
  depth: number;
  /** Which main branch it belongs to, for its color. -1 for the root. */
  branch: number;
  /** The top left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
  side: -1 | 0 | 1;
  parent: string | null;
  children: number;
  folded: boolean;
}
export interface Link {
  from: string;
  to: string;
  branch: number;
  path: string;
}
export interface MapLayout {
  boxes: Box[];
  links: Link[];
  left: number;
  top: number;
  width: number;
  height: number;
}

export type Measure = (text: string, size: number) => number;
/** Where there is no screen to measure with. */
export const roughly: Measure = (text, size) => [...text].reduce((sum, c) => sum + (/[ilI.,:;'|!]/.test(c) ? 0.3 : /[mwMW@]/.test(c) ? 0.9 : c.charCodeAt(0) > 0x2e80 ? 1 : 0.56), 0) * size;

export const fontSize = (depth: number) => (depth === 0 ? 18 : depth === 1 ? 15 : 14);
export const LINE = 1.35;
const WIDEST = 240;
const PAD_X = 14;
const PAD_Y = 8;
const GAP_X = 48;
const GAP_Y = 10;

function wrap(text: string, size: number, measure: Measure): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (measure(longer, size) <= WIDEST) line = longer;
      else {
        if (line) out.push(line);
        line = "";
        // A word longer than a line, such as an address, is cut.
        for (const char of word) {
          if (measure(line + char, size) > WIDEST) {
            out.push(line);
            line = char;
          } else line += char;
        }
      }
    }
    out.push(line);
  }
  return out;
}

export function layoutMap(root: Topic, measure: Measure = roughly): MapLayout {
  const boxes = new Map<string, Box>();
  const heights = new Map<string, number>();

  const size = (topic: Topic, depth: number, branch: number, parent: string | null) => {
    const points = fontSize(depth);
    const lines = wrap(topic.text, points, measure);
    const box: Box = {
      id: topic.id,
      lines,
      depth,
      branch,
      parent,
      x: 0,
      y: 0,
      side: 0,
      width: Math.ceil(Math.max(32, ...lines.map((line) => measure(line, points)))) + PAD_X * 2,
      height: Math.ceil(lines.length * points * LINE) + PAD_Y * 2,
      children: topic.children.length,
      folded: Boolean(topic.folded && topic.children.length),
    };
    boxes.set(topic.id, box);
    const shown = box.folded ? [] : topic.children;
    const under = shown.reduce((sum, child, i) => sum + size(child, depth + 1, depth ? branch : i, topic.id) + (i ? GAP_Y : 0), 0);
    const total = Math.max(box.height, under);
    heights.set(topic.id, total);
    return total;
  };
  size(root, 0, -1, null);

  const top = boxes.get(root.id)!;
  top.x = -top.width / 2;
  top.y = -top.height / 2;

  // The first branches go right until that side holds half of the height, and the rest go left.
  const branches = root.folded ? [] : root.children;
  const total = branches.reduce((sum, child) => sum + heights.get(child.id)!, 0);
  let filled = 0;
  const right = branches.filter((child) => {
    const before = filled;
    filled += heights.get(child.id)!;
    return before < total / 2;
  });
  const left = branches.slice(right.length);

  const links: Link[] = [];
  const stack = (children: Topic[], from: Box, side: -1 | 1, middle: number) => {
    const all = children.reduce((sum, child) => sum + heights.get(child.id)!, 0) + GAP_Y * Math.max(0, children.length - 1);
    let y = middle - all / 2;
    for (const child of children) {
      const box = boxes.get(child.id)!;
      const tall = heights.get(child.id)!;
      const center = y + tall / 2;
      box.side = side;
      box.x = side === 1 ? from.x + from.width + GAP_X : from.x - GAP_X - box.width;
      box.y = center - box.height / 2;
      const start = side === 1 ? from.x + from.width : from.x;
      const end = side === 1 ? box.x : box.x + box.width;
      const sy = from.y + from.height / 2;
      const bend = start + (end - start) / 2;
      links.push({ from: from.id, to: box.id, branch: box.branch, path: `M${start} ${sy}C${bend} ${sy} ${bend} ${center} ${end} ${center}` });
      if (!box.folded) stack(child.children, box, side, center);
      y += tall + GAP_Y;
    }
  };
  stack(right, top, 1, 0);
  stack(left, top, -1, 0);

  const placed = [...boxes.values()].filter((box) => box.depth === 0 || box.side !== 0);
  const minX = Math.min(...placed.map((box) => box.x)) - 24;
  const minY = Math.min(...placed.map((box) => box.y)) - 24;
  return {
    boxes: placed,
    links,
    left: minX,
    top: minY,
    width: Math.max(...placed.map((box) => box.x + box.width)) + 24 - minX,
    height: Math.max(...placed.map((box) => box.y + box.height)) + 24 - minY,
  };
}

/** Colors of the main branches, in order. Dark enough to carry white text and to read as lines on white. */
export const BRANCH_COLORS = ["#2f6fb5", "#177e66", "#a0522d", "#7a55a8", "#b0487a", "#8a6d00", "#0f7f8c", "#c2503c"];

/** A drawing of the map that needs nothing else to be read. */
export function mapSvg(root: Topic, measure: Measure = roughly): string {
  const { boxes, links, left, top, width, height } = layoutMap(root, measure);
  const color = (branch: number) => (branch < 0 ? "#1f2937" : BRANCH_COLORS[branch % BRANCH_COLORS.length]);
  const paths = links.map((link) => `<path d="${link.path}" fill="none" stroke="${color(link.branch)}" stroke-width="2"/>`);
  const shapes = boxes.map((box) => {
    const solid = box.depth < 2;
    const points = fontSize(box.depth);
    const text = box.lines.map((line, i) => `<tspan x="${box.x + box.width / 2}" y="${box.y + PAD_Y + points * (i * LINE + 1)}">${xmlText(line)}</tspan>`).join("");
    return `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="6" fill="${solid ? color(box.branch) : "#ffffff"}" stroke="${color(box.branch)}" stroke-width="1.5"/><text font-size="${points}" text-anchor="middle" fill="${solid ? "#ffffff" : "#111827"}">${text}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}" width="${Math.ceil(width)}" height="${Math.ceil(height)}" font-family="system-ui, sans-serif"><rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#ffffff"/>${paths.join("")}${shapes.join("")}</svg>`;
}
