import { ToolError, type OptionValues } from "../../core/contract";
import type { Area } from "../../core/pixels";

/** The part of a picture that stays. */
export function planCrop(width: number, height: number, options: OptionValues): Area {
  const shape = String(options.shape);
  if (shape === "pixels") {
    const x = Number(options.x);
    const y = Number(options.y);
    if (x >= width || y >= height)
      throw new ToolError("invalid_input", `The crop starts outside the picture, which is ${width} × ${height}.`, { fix: "Lower Left or Top." });
    const rest = (wanted: number, room: number) => (wanted ? Math.min(wanted, room) : room);
    return { x, y, width: rest(Number(options.width), width - x), height: rest(Number(options.height), height - y) };
  }
  const [across, down] = shape === "circle" ? [1, 1] : shape === "custom" ? parseRatio(String(options.ratio)) : shape.split(":").map(Number);
  // The largest area with this shape, made smaller by the zoom setting.
  const unit = Math.min(width / across, height / down) * (Number(options.zoom) / 100);
  const size = { width: Math.max(1, Math.round(across * unit)), height: Math.max(1, Math.round(down * unit)) };
  const [vertical, horizontal] = String(options.position).split("-");
  const place = (at: string, room: number) => (at === "left" || at === "top" ? 0 : at === "right" || at === "bottom" ? room : Math.round(room / 2));
  return { x: place(horizontal, width - size.width), y: place(vertical, height - size.height), ...size };
}

export function parseRatio(text: string): [number, number] {
  const match = /^\s*(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)\s*$/i.exec(text);
  const [across, down] = match ? [Number(match[1]), Number(match[2])] : [0, 0];
  if (!across || !down) throw new ToolError("invalid_input", `"${text}" is not a shape.`, { fix: "Write two numbers, such as 5:7." });
  return [across, down];
}
