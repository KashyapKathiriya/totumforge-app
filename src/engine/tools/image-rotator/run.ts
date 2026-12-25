import { type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { paint, pictureOutput, saveFormat } from "../../core/picture";
import { turnedSize } from "./turn";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  // The browser applies the camera's direction tag while opening, so the picture is already upright.
  const image = await openImage(file);
  signal.throwIfAborted();
  const from = { width: image.width, height: image.height };
  const degrees = options.turn === "free" ? Number(options.angle) : Number(options.turn);
  const size = turnedSize(from.width, from.height, degrees);
  const format = await saveFormat(file, "same");
  const [canvas, context] = makeCanvas(size.width, size.height, file.name);
  if (format === "jpeg") paint(context, String(options.background));
  context.imageSmoothingQuality = "high";
  context.translate(size.width / 2, size.height / 2);
  // The mirror comes first here, so it applies to the picture as it looks after turning.
  context.scale(options.horizontal ? -1 : 1, options.vertical ? -1 : 1);
  context.rotate((degrees * Math.PI) / 180);
  context.drawImage(image, -from.width / 2, -from.height / 2);
  image.close();
  const done = [
    degrees ? `turned ${degrees}°` : "",
    options.horizontal ? "mirrored left to right" : "",
    options.vertical ? "mirrored top to bottom" : "",
  ].filter(Boolean);
  const words = done.join(", ") || "upright, with the camera direction applied";
  return pictureOutput(file, canvas, format, "-rotated", from, [words[0].toUpperCase() + words.slice(1)]);
};
