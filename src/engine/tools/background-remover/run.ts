import type { FileItem, RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { modelUrl } from "../../core/models";
import { openModel, ort, planes } from "../../core/onnx";
import { paint, pictureOutput } from "../../core/picture";
import { alpha, inputSize } from "./mask";

const MODELS = {
  // MODNet, Apache-2.0.
  person: modelUrl("Xenova/modnet", "fa2fa546052fba4c08921230a26cc69a333fca12", "onnx/model.onnx"),
  // U²-Net (small), Apache-2.0.
  object: modelUrl("BritishWerewolf/U-2-Netp", "7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8", "onnx/model.onnx"),
};

export const run: RunTool = async (inputs, options, context) => {
  const [file] = inputs.files as FileItem[];
  const person = options.subject !== "object";
  const image = await openImage(file);
  const session = await openModel(person ? MODELS.person : MODELS.object, context);
  context.signal.throwIfAborted();
  context.progress(0.7, "Finding the subject");

  const { width, height } = image;
  const [w, h] = person ? inputSize(width, height) : [320, 320];
  const [small, look] = makeCanvas(w, h, file.name);
  look.drawImage(image, 0, 0, w, h);
  const pixels = look.getImageData(0, 0, w, h).data;
  const data = person
    ? planes(pixels, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5])
    : planes(pixels, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225], pixels.reduce((most, v, i) => (i % 4 < 3 && v > most ? v : most), 1));
  const found = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", data, [1, 3, h, w]) });
  const matte = found[session.outputNames[0]].data as Float32Array;
  context.signal.throwIfAborted();

  // The mask is drawn small and stretched over the picture, which softens its edge.
  look.putImageData(new ImageData(alpha(matte, !person), w, h), 0, 0);
  const [canvas, paper] = makeCanvas(width, height, file.name);
  paper.drawImage(image, 0, 0);
  image.close();
  paper.globalCompositeOperation = "destination-in";
  paper.imageSmoothingQuality = "high";
  paper.drawImage(small, 0, 0, width, height);
  if (options.fill === "color") {
    paper.globalCompositeOperation = "destination-over";
    paint(paper, String(options.color));
  }
  const output = await pictureOutput(file, canvas, "png", "-no-background", { width, height });
  if (options.fill === "clear") output.image!.clear = true;
  return output;
};
