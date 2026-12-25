import { ToolError, type OptionValues } from "../../core/contract";
import type { Area } from "../../core/pixels";

const MAX_PIECES = 200;

/** Cuts a length into parts that differ by at most one pixel and add up exactly. */
const cuts = (length: number, parts: number) => Array.from({ length: parts + 1 }, (_, i) => Math.round((i * length) / parts));

export function planPieces(width: number, height: number, options: OptionValues): Area[] {
  const check = (n: number) => {
    if (n > MAX_PIECES) throw new ToolError("too_large", `That makes ${n.toLocaleString("en")} pieces.`, { fix: `Choose up to ${MAX_PIECES}.` });
  };
  const grid = (xs: number[], ys: number[]) =>
    ys
      .slice(1)
      .flatMap((bottom, row) =>
        xs.slice(1).map((right, column) => ({ x: xs[column], y: ys[row], width: right - xs[column], height: bottom - ys[row] })),
      );

  if (options.mode === "slices") {
    const tall = Number(options.slice);
    check(Math.ceil(height / tall));
    const ys = Array.from({ length: Math.ceil(height / tall) + 1 }, (_, i) => Math.min(height, i * tall));
    return grid([0, width], ys);
  }
  if (options.mode === "carousel") {
    const slides = Number(options.slides);
    const [across, down] = String(options.shape).split(":").map(Number);
    // The largest strip of equal slides that fits, taken from the middle.
    const slideWidth = Math.floor(Math.min(width / slides, (height * across) / down));
    const slideHeight = Math.round((slideWidth * down) / across);
    if (slideWidth < 1 || slideHeight < 1)
      throw new ToolError("invalid_input", "The picture is too small for that many slides.", { fix: "Use fewer slides." });
    const left = Math.floor((width - slideWidth * slides) / 2);
    const top = Math.max(0, Math.floor((height - slideHeight) / 2));
    return Array.from({ length: slides }, (_, i) => ({ x: left + i * slideWidth, y: top, width: slideWidth, height: Math.min(slideHeight, height) }));
  }
  const [columns, rows] = [Number(options.columns), Number(options.rows)];
  check(columns * rows);
  if (columns > width || rows > height)
    throw new ToolError("invalid_input", "There are more pieces than pixels.", { fix: "Use fewer rows or columns." });
  return grid(cuts(width, columns), cuts(height, rows));
}
