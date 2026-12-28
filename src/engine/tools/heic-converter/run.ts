import type { FileItem, RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { outputName } from "../../core/picture";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  const { width, height } = image;
  const [canvas, context] = makeCanvas(width, height, file.name);
  context.drawImage(image, 0, 0);
  image.close();
  const format = String(options.format);
  const blob = await encodeImage(canvas, format, Number(options.quality));
  return {
    kind: "file",
    file: { name: outputName(file, "", blob.type), blob, type: blob.type },
    facts: [`${width} × ${height}`, `${formatBytes(file.blob.size)} to ${formatBytes(blob.size)}`],
    image: { from: { width, height }, to: { width, height } },
  };
};

/** So that the decoder is there when offline. */
export const load = () => import("libheif-js/wasm-bundle");
