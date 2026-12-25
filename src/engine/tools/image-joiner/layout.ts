import type { Area } from "../../core/pixels";

export interface Join {
  direction: "row" | "column";
  align: "start" | "center" | "end";
  /** Scales every picture to the first one's height in a row, or width in a column. */
  match: boolean;
  /** Space between pictures. Below zero they overlap. */
  gap: number;
}

export function planJoin(sizes: { width: number; height: number }[], { direction, align, match, gap }: Join) {
  const row = direction === "row";
  const scaled = sizes.map(({ width, height }) => {
    const scale = match ? (row ? sizes[0].height / height : sizes[0].width / width) : 1;
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  });
  const along = (size: { width: number; height: number }) => (row ? size.width : size.height);
  const across = (size: { width: number; height: number }) => (row ? size.height : size.width);
  const widest = Math.max(...scaled.map(across));
  let at = 0;
  let end = 0;
  const places: Area[] = scaled.map((size) => {
    const offset = align === "start" ? 0 : align === "end" ? widest - across(size) : Math.round((widest - across(size)) / 2);
    const place = row ? { x: at, y: offset, ...size } : { x: offset, y: at, ...size };
    end = Math.max(end, at + along(size));
    // An overlap larger than the picture would push the next one off the start.
    at = Math.max(0, at + along(size) + gap);
    return place;
  });
  return { width: row ? end : widest, height: row ? widest : end, places };
}
