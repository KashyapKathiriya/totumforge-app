import { type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { pictureOutput, saveFormat, paint } from "../../core/picture";
import { rasterCanvas, readRaster } from "../../core/raster";
import { makeCanvas } from "../../core/image";
import { adjust, NONE, withLook, type Settings } from "./adjust";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const picture = await readRaster(file as EngineFile);
  signal.throwIfAborted();
  progress(0.3, "Adjusting");
  const sliders = Object.fromEntries(Object.keys(NONE).map((key) => [key, Number(options[key])])) as unknown as Settings;
  adjust(picture.data, picture.width, picture.height, withLook(String(options.look), sliders));
  signal.throwIfAborted();
  const format = await saveFormat(file, String(options.format));
  let canvas = rasterCanvas(picture, file.name);
  if (format === "jpeg") {
    // JPEG cannot be see-through, so those areas turn white.
    const [flat, context] = makeCanvas(picture.width, picture.height, file.name);
    paint(context, "#ffffff");
    context.drawImage(canvas, 0, 0);
    canvas = flat;
  }
  return pictureOutput(file, canvas, format, "-adjusted", { width: picture.width, height: picture.height });
};
