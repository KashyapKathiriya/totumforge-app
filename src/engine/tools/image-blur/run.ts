import { type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { paint, pictureOutput, saveFormat } from "../../core/picture";
import { boxBlur, pixelate } from "../../core/pixels";
import { count } from "../../core/text";
import { parseAreas } from "./areas";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const from = { width: image.width, height: image.height };
  const areas = parseAreas(String(options.areas), from.width, from.height);
  const format = await saveFormat(file, "same");
  const [canvas, context] = makeCanvas(from.width, from.height, file.name);
  if (format === "jpeg") paint(context, "#ffffff");
  context.drawImage(image, 0, 0);
  image.close();
  const effect = String(options.effect);
  for (const area of areas) {
    signal.throwIfAborted();
    if (effect === "solid") {
      context.fillStyle = String(options.color);
      context.fillRect(area.x, area.y, area.width, area.height);
      continue;
    }
    // Strength follows the size of the area, so large text is hidden as well as small text.
    const size = Math.max(2, Math.round((Math.min(area.width, area.height) * Number(options.strength)) / 100));
    const pixels = context.getImageData(area.x, area.y, area.width, area.height);
    const all = { x: 0, y: 0, width: area.width, height: area.height };
    if (effect === "blur") boxBlur(pixels.data, area.width, all, Math.ceil(size / 2));
    else pixelate(pixels.data, area.width, all, size);
    context.putImageData(pixels, area.x, area.y);
  }
  const warning = effect === "solid" ? "Covered with solid color" : "Blur and pixels can sometimes be undone. Use solid fill for secrets";
  return pictureOutput(file, canvas, format, "-hidden", from, [count(areas.length, "area"), warning]);
};
