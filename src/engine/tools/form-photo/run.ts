import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { outputName, paint } from "../../core/picture";
import { bestQuality } from "../../core/quality-search";
import { cropBox, padJpeg, whiten } from "./fit";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const preset = String(options.preset);
  // 35 × 45 mm at 300 dots per inch. A US visa photo is 600 to 1200 pixels square and at most 240 KB.
  const [width, height] =
    preset === "35x45" ? [413, 531] : preset === "us-visa" ? [600, 600] : [Math.round(Number(options.width)), Math.round(Number(options.height))];
  const most = preset === "us-visa" ? Math.min(240, Number(options.most)) : Number(options.most);
  const least = Number(options.least);
  if (least > most) throw new ToolError("invalid_input", "The least size is larger than the most.", { fix: `Use ${most} KB or less.` });

  const image = await openImage(file);
  signal.throwIfAborted();
  const box = cropBox(image.width, image.height, width / height, Number(options.zoom) / 100, Number(options.across), Number(options.down));
  const [canvas, context] = makeCanvas(width, height, file.name);
  paint(context, "#ffffff");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, width, height);
  const stretched = box.w < width - 1;
  const from = { width: image.width, height: image.height };
  image.close();
  if (preset === "signature" && options.clean) {
    const pixels = context.getImageData(0, 0, width, height);
    whiten(pixels.data);
    context.putImageData(pixels, 0, 0);
  }

  const found = await bestQuality((quality) => encodeImage(canvas, "jpeg", quality), most * 1024);
  if (!found)
    throw new ToolError("invalid_input", `${width} × ${height} pixels does not fit in ${most} KB.`, { fix: "Allow more KB, or use fewer pixels." });
  let bytes = new Uint8Array(await found.blob.arrayBuffer());
  const padded = bytes.length < least * 1024;
  if (padded) bytes = padJpeg(bytes, least * 1024) as Uint8Array<ArrayBuffer>;
  const blob = new Blob([bytes], { type: "image/jpeg" });

  const facts = [`${width} × ${height}`, formatBytes(blob.size), `Quality ${found.quality}%`];
  if (padded) facts.push(`Filled up to ${least} KB without changing the picture`);
  if (stretched) facts.push("The picture was enlarged, so it may look soft");
  return { kind: "file", file: { name: outputName(file, "-form", blob.type), blob, type: blob.type }, facts, image: { from, to: { width, height } } };
};
