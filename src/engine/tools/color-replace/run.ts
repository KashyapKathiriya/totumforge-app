import { requireColor } from "../../core/color-input";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { pictureOutput, saveFormat } from "../../core/picture";
import { rasterCanvas, readRaster } from "../../core/raster";
import { replaceColor } from "./replace";

const bytes = (color: string) => requireColor(color).rgb.map((v) => Math.round(v * 255)) as [number, number, number];

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const picture = await readRaster(file);
  signal.throwIfAborted();
  const { width, height, data } = picture;
  const at = (percent: unknown, length: number) => Math.min(length - 1, Math.floor((Number(percent) / 100) * length));
  const point = options.pick === "color" ? null : options.pick === "corner" ? 0 : at(options.pointY, height) * width + at(options.pointX, width);
  const from =
    point === null ? bytes(String(options.from)) : ([data[point * 4], data[point * 4 + 1], data[point * 4 + 2]] as [number, number, number]);
  const see = options.mode === "transparent";
  const connected = Boolean(options.connected) && point !== null;
  const changed = replaceColor(data, width, height, {
    from,
    to: see ? null : bytes(String(options.to)),
    tolerance: Number(options.tolerance),
    softness: Number(options.softness),
    shading: Boolean(options.shading),
    seed: connected ? point : undefined,
  });
  if (!changed)
    throw new ToolError("invalid_input", `No pixel of ${file.name} is close to that color.`, { fix: "Raise the tolerance or pick another color." });
  // JPEG cannot hold see-through pixels.
  let format = await saveFormat(file, "same");
  if (see && format === "jpeg") format = "png";
  const hex = `#${from.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  const share = (changed / (width * height)) * 100;
  return pictureOutput(file, rasterCanvas(picture, file.name), format, "-recolored", { width, height }, [
    `${share < 0.1 ? "Under 0.1" : share.toFixed(1)}% changed`,
    `from ${hex}`,
  ]);
};
