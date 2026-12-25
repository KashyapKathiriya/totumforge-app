import type { OptionValues } from "../../core/contract";

interface Box {
  width: number;
  height: number;
}
export interface Plan {
  /** Size of the new picture. */
  canvas: Box;
  /** The part of the original that is used. */
  from: Box & { x: number; y: number };
  /** Where that part goes. */
  to: Box & { x: number; y: number };
}

const whole = (n: number) => Math.max(1, Math.round(n));
const scaled = ({ width, height }: Box, scale: number): Box => ({ width: whole(width * scale), height: whole(height * scale) });

/** Works out the new size and what goes where. */
export function planSize(image: Box, options: OptionValues): Plan {
  const limit = options.enlarge ? Infinity : 1;
  const all = { x: 0, y: 0, width: image.width, height: image.height };
  const simply = (scale: number, most = limit): Plan => {
    const canvas = scaled(image, Math.min(scale, most));
    return { canvas, from: all, to: { x: 0, y: 0, ...canvas } };
  };
  if (options.by === "longest") return simply(Number(options.longest) / Math.max(image.width, image.height));
  // A percentage above 100 can only mean that the image should grow.
  if (options.by === "percent") return simply(Number(options.percent) / 100, Infinity);

  const [width, height] = options.by === "preset" ? String(options.preset).split("x").map(Number) : [Number(options.width), Number(options.height)];
  if (!width && !height) return simply(1);
  if (!width || !height) return simply(width ? width / image.width : height / image.height);
  const [inside, over] = [Math.min(width / image.width, height / image.height), Math.max(width / image.width, height / image.height)];
  if (options.fit === "inside") return simply(inside);
  if (options.fit === "stretch") {
    const canvas = { width: Math.min(width, image.width * limit), height: Math.min(height, image.height * limit) };
    return { canvas, from: all, to: { x: 0, y: 0, ...canvas } };
  }
  if (options.fit === "pad") {
    const size = scaled(image, Math.min(inside, limit));
    const canvas = { width, height };
    return { canvas, from: all, to: { ...size, x: Math.round((width - size.width) / 2), y: Math.round((height - size.height) / 2) } };
  }
  // A small image keeps the shape that was asked for, at the largest size it can fill.
  const shrink = Math.min(1, limit / over);
  const canvas = scaled({ width, height }, shrink);
  const part = { width: Math.min(image.width, whole(width / over)), height: Math.min(image.height, whole(height / over)) };
  return { canvas, from: { ...part, x: (image.width - part.width) / 2, y: (image.height - part.height) / 2 }, to: { x: 0, y: 0, ...canvas } };
}
