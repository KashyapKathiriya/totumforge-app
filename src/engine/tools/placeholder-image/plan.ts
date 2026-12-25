import { ToolError } from "../../core/contract";

export interface Size {
  width: number;
  height: number;
}
const MAX_SIZES = 50;
const MAX_SIDE = 8000;
const MAX_TOTAL = 100_000_000;

/** Reads sizes such as "800x600", one per line or split by commas. One number makes a square. */
export function parseSizes(text: string): Size[] {
  const items = text
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (!items.length) throw new ToolError("invalid_input", "There is no size.", { fix: "Type one, such as 800x600." });
  if (items.length > MAX_SIZES)
    throw new ToolError("too_large", `${items.length} sizes are too many.`, { fix: `Make up to ${MAX_SIZES} at a time.` });
  const sizes = items.map((item) => {
    const match = /^(\d+)\s*(?:[x×*]\s*(\d+))?$/i.exec(item);
    const [width, height] = match ? [Number(match[1]), Number(match[2] ?? match[1])] : [0, 0];
    if (!width || !height) throw new ToolError("invalid_input", `"${item}" is not a size.`, { fix: "Write width x height, such as 800x600." });
    if (width > MAX_SIDE || height > MAX_SIDE)
      throw new ToolError("too_large", `${item} is too large.`, { fix: `Keep each side up to ${MAX_SIDE} pixels.` });
    return { width, height };
  });
  if (sizes.reduce((sum, { width, height }) => sum + width * height, 0) > MAX_TOTAL)
    throw new ToolError("too_large", "Together these sizes are too large.", { fix: "Make fewer or smaller pictures." });
  return sizes;
}

/** A guess at a font size that keeps the label inside, at about 0.6 of the size per letter. */
export const fontSize = ({ width, height }: Size, label: string) =>
  Math.max(1, Math.round(Math.min(height * 0.3, (width * 0.85) / (Math.max(1, [...label].length) * 0.6))));

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function placeholderSvg(size: Size, label: string, background: string, color: string): string {
  const { width, height } = size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${background}"/><text x="50%" y="50%" fill="${color}" font-family="sans-serif" font-size="${fontSize(size, label)}" text-anchor="middle" dominant-baseline="central">${escape(label)}</text></svg>`;
}
