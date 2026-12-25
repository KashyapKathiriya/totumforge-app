import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas, MAX_PIXELS, openImage } from "../../core/image";
import { difference } from "./diff";

export const run: RunTool = async (inputs, options, { signal }) => {
  const files = inputs.files as FileItem[];
  if (files.length !== 2) throw new ToolError("invalid_input", "Comparing needs exactly two pictures.", { fix: "Keep two pictures in the list." });
  const [first, second] = [await openImage(files[0]), await openImage(files[1])];
  signal.throwIfAborted();
  // Pictures of different sizes line up at the top left, and the extra counts as changed.
  const width = Math.max(first.width, second.width);
  const height = Math.max(first.height, second.height);
  const view = String(options.view);
  const total = view === "side" ? width * 2 : width;
  if (total * height > MAX_PIXELS / 2)
    throw new ToolError("too_large", "These pictures are too large to compare.", { fix: "Resize both to 25 megapixels or less." });

  const layer = (image: ImageBitmap) => {
    const [canvas, context] = makeCanvas(width, height, "The comparison");
    context.drawImage(image, 0, 0);
    return [canvas, context.getImageData(0, 0, width, height).data] as const;
  };
  const [a, aData] = layer(first);
  const [b, bData] = layer(second);
  const { out, changed } = difference(aData, bData, Number(options.tolerance));

  const [canvas, context] = makeCanvas(total, height, "The comparison");
  if (view === "difference") context.putImageData(new ImageData(out, width, height), 0, 0);
  else if (view === "side") {
    context.drawImage(a, 0, 0);
    context.drawImage(b, width, 0);
    context.fillStyle = "#e6003c";
    context.fillRect(width - 1, 0, 2, height);
  } else if (view === "overlay") {
    context.drawImage(a, 0, 0);
    context.globalAlpha = Number(options.mix) / 100;
    context.drawImage(b, 0, 0);
  } else {
    const at = Math.round((width * Number(options.split)) / 100);
    context.drawImage(a, 0, 0);
    context.clearRect(at, 0, width - at, height);
    if (at < width) context.drawImage(b, at, 0, width - at, height, at, 0, width - at, height);
    context.fillStyle = "#e6003c";
    context.fillRect(at - 1, 0, 2, height);
  }
  const sizes = first.width === second.width && first.height === second.height;
  first.close();
  second.close();

  const blob = await encodeImage(canvas, "png", 100);
  const share = (changed / (width * height)) * 100;
  return {
    kind: "file",
    file: { name: `comparison-${view}.png`, blob, type: blob.type },
    facts: [
      changed ? `${changed.toLocaleString("en")} pixels differ, ${share < 0.01 ? "under 0.01" : share.toFixed(2)}%` : "No pixels differ",
      ...(sizes ? [] : ["The sizes are not the same"]),
      formatBytes(blob.size),
    ],
  };
};
