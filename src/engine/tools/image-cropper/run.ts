import { type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { paint, pictureOutput, saveFormat } from "../../core/picture";
import { planCrop } from "./crop";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const from = { width: image.width, height: image.height };
  const part = planCrop(image.width, image.height, options);
  const circle = options.shape === "circle";
  let format = await saveFormat(file, String(options.format));
  const facts = [`Cut from ${from.width} × ${from.height} at ${part.x}, ${part.y}`];
  if (circle && format === "jpeg") {
    format = "png";
    facts.push("Saved as PNG, because JPEG cannot be see-through");
  }
  const [canvas, context] = makeCanvas(part.width, part.height, file.name);
  if (format === "jpeg") paint(context, "#ffffff");
  if (circle) {
    context.beginPath();
    context.arc(part.width / 2, part.height / 2, part.width / 2, 0, Math.PI * 2);
    context.clip();
  }
  context.drawImage(image, part.x, part.y, part.width, part.height, 0, 0, part.width, part.height);
  image.close();
  return pictureOutput(file, canvas, format, "-cropped", from, facts);
};
