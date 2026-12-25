import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, MAX_PIXELS, openImage } from "../../core/image";
import { paint, pictureOutput, saveFormat } from "../../core/picture";
import { boxBlur } from "../../core/pixels";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const from = { width: image.width, height: image.height };
  const short = Math.min(from.width, from.height);
  // Percentages keep the same look on small and large photos.
  const pad = Math.round((short * Number(options.padding)) / 100);
  const border = Math.round((short * Number(options.border)) / 100);
  const radius = Math.round((short * Number(options.radius)) / 100);
  const edge = pad + border;
  const [width, height] = [from.width + edge * 2, from.height + edge * 2];
  if (width * height > MAX_PIXELS) throw new ToolError("too_large", `${width} × ${height} pixels is too large.`, { fix: "Use less space around." });

  const fill = String(options.fill);
  let format = await saveFormat(file, String(options.format));
  const facts: string[] = [];
  if (format === "jpeg" && fill === "none") {
    format = "png";
    facts.push("Saved as PNG, because JPEG cannot be see-through");
  }
  const [canvas, context] = makeCanvas(width, height, file.name);
  if (fill === "color") paint(context, String(options.background));
  else if (format === "jpeg") paint(context, "#ffffff");
  if (fill === "blur") {
    // A tiny copy is blurred and then stretched, which is fast at any size.
    const scale = 160 / Math.max(width, height);
    const [small, smallContext] = makeCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), file.name);
    const cover = Math.max(small.width / from.width, small.height / from.height);
    const [w, h] = [from.width * cover, from.height * cover];
    smallContext.drawImage(image, (small.width - w) / 2, (small.height - h) / 2, w, h);
    const pixels = smallContext.getImageData(0, 0, small.width, small.height);
    boxBlur(pixels.data, small.width, { x: 0, y: 0, width: small.width, height: small.height }, 6);
    smallContext.putImageData(pixels, 0, 0);
    context.imageSmoothingQuality = "high";
    context.drawImage(small, 0, 0, width, height);
  }

  const box = (inset: number, round: number) => {
    context.beginPath();
    context.roundRect(inset, inset, width - inset * 2, height - inset * 2, round);
  };
  const outer = radius ? radius + border : 0;
  if (options.shadow) {
    context.save();
    context.shadowColor = "rgb(0 0 0 / 0.45)";
    context.shadowBlur = Math.round(short * 0.04);
    context.shadowOffsetY = Math.round(short * 0.015);
    context.fillStyle = border ? String(options.color) : "#000000";
    box(pad, outer);
    context.fill();
    context.restore();
  } else if (border) {
    context.fillStyle = String(options.color);
    box(pad, outer);
    context.fill();
  }
  context.save();
  box(edge, radius);
  context.clip();
  // What the border or shadow painted under the picture must not show through see-through parts.
  context.clearRect(0, 0, width, height);
  if (format === "jpeg") paint(context, "#ffffff");
  context.drawImage(image, edge, edge);
  context.restore();
  image.close();
  if (options.shadow && !pad) facts.push("A shadow needs padding to show");
  return pictureOutput(file, canvas, format, "-framed", from, facts);
};
