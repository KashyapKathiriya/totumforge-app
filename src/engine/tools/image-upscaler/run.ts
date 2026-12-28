import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { modelUrl } from "../../core/models";
import { openModel, ort, planes } from "../../core/onnx";
import { pictureOutput } from "../../core/picture";
import { spans } from "./tiles";

// Swin2SR (lightweight, 2×), Apache-2.0.
const MODEL = modelUrl("Xenova/swin2SR-lightweight-x2-64", "92a21aca5713f20faf9a87590cdfbdce2e34112c", "onnx/model.onnx");
const MOST = 1024 * 1024;
const TILE = 128;
const OVERLAP = 16;

export const run: RunTool = async (inputs, _, context) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  const { width, height } = image;
  if (width * height > MOST)
    throw new ToolError("too_large", `${file.name} is ${width} × ${height} pixels.`, { fix: "Use a picture of up to 1 megapixel." });
  const session = await openModel(MODEL, context);
  const [source, look] = makeCanvas(width, height, file.name);
  look.drawImage(image, 0, 0);
  image.close();
  const [canvas, paper] = makeCanvas(width * 2, height * 2, file.name);

  const across = spans(width, TILE, OVERLAP);
  const down = spans(height, TILE, OVERLAP);
  let done = 0;
  for (const [top, bottom] of down) {
    for (const [left, right] of across) {
      context.signal.throwIfAborted();
      context.progress(0.55 + (done++ / (across.length * down.length)) * 0.45, "Enlarging");
      // The model reads sides in steps of 8, so the edge is repeated up to the next step.
      const w = Math.ceil((right - left) / 8) * 8;
      const h = Math.ceil((bottom - top) / 8) * 8;
      const [piece, draw] = makeCanvas(w, h, file.name);
      draw.drawImage(source, left, top, w, h, 0, 0, w, h);
      if (w > right - left) draw.drawImage(piece, right - left - 1, 0, 1, h, right - left, 0, w - (right - left), h);
      if (h > bottom - top) draw.drawImage(piece, 0, bottom - top - 1, w, 1, 0, bottom - top, w, h - (bottom - top));
      const data = planes(draw.getImageData(0, 0, w, h).data, [0, 0, 0], [1, 1, 1]);
      const found = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", data, [1, 3, h, w]) });
      const out = found[session.outputNames[0]];
      const values = out.data as Float32Array;
      const [outH, outW] = [out.dims[2], out.dims[3]];
      const big = new ImageData(outW, outH);
      for (let i = 0; i < outW * outH; i++) {
        for (let c = 0; c < 3; c++) big.data[i * 4 + c] = values[c * outW * outH + i] * 255;
        big.data[i * 4 + 3] = 255;
      }
      // Half of each shared edge is left to the neighbour, which hides the seams.
      const cutX = left ? OVERLAP : 0;
      const cutY = top ? OVERLAP : 0;
      paper.putImageData(big, left * 2, top * 2, cutX, cutY, (right - left) * 2 - cutX, (bottom - top) * 2 - cutY);
    }
  }
  return pictureOutput(file, canvas, "png", "-2x", { width, height });
};
