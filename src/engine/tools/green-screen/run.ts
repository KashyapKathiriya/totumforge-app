import { requireColor } from "../../core/color-input";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas } from "../../core/image";
import { paint, pictureOutput } from "../../core/picture";
import { rasterCanvas, readRaster } from "../../core/raster";
import { chromaKey, screenColor, type Rgb } from "./key";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const picture = await readRaster(file);
  signal.throwIfAborted();
  const { width, height, data } = picture;
  const key =
    options.key === "auto"
      ? screenColor(data, width, height)
      : options.key === "green"
        ? ([0, 177, 64] as Rgb)
        : options.key === "blue"
          ? ([0, 71, 187] as Rgb)
          : (requireColor(String(options.color)).rgb.map((v) => Math.round(v * 255)) as Rgb);
  if (Math.max(...key) - Math.min(...key) < 30)
    throw new ToolError("invalid_input", "A gray, black or white color cannot be keyed.", { fix: "Use Color replace for those." });
  const gone = chromaKey(data, key, Number(options.tolerance), Number(options.softness), Number(options.spill));
  if (!gone)
    throw new ToolError("invalid_input", `No screen color was found in ${file.name}.`, { fix: "Pick the screen color, or raise the tolerance." });
  const format = String(options.format);
  let canvas = rasterCanvas(picture, file.name);
  if (options.behind === "color" || format === "jpeg") {
    const [flat, context] = makeCanvas(width, height, file.name);
    paint(context, options.behind === "color" ? String(options.background) : "#ffffff");
    context.drawImage(canvas, 0, 0);
    canvas = flat;
  }
  const hex = `#${key.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  return pictureOutput(file, canvas, format, "-keyed", { width, height }, [`${((gone / (width * height)) * 100).toFixed(0)}% removed`, `key ${hex}`]);
};
