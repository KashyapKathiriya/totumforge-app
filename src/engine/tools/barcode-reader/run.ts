import jsQR from "jsqr";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { describeContent } from "./content";

export const run: RunTool = async (inputs, _options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  // Large photos are searched at smaller sizes too, which often works better on blurred codes.
  const longest = Math.max(image.width, image.height);
  const tried = new Set<number>();
  let found: ReturnType<typeof jsQR> = null;
  for (const side of [1600, 1000, 600, 3000]) {
    signal.throwIfAborted();
    const scale = Math.min(1, side / longest);
    const [width, height] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
    if (tried.has(width)) continue;
    tried.add(width);
    // A white edge gives codes cropped tight the empty border that scanners need.
    const edge = Math.round(Math.max(width, height) * 0.05);
    const [, context] = makeCanvas(width + edge * 2, height + edge * 2, file.name);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width + edge * 2, height + edge * 2);
    context.drawImage(image, edge, edge, width, height);
    const pixels = context.getImageData(0, 0, width + edge * 2, height + edge * 2);
    found = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: "attemptBoth" });
    if (found) break;
  }
  image.close();
  if (!found)
    throw new ToolError("invalid_input", `No QR code was found in ${file.name}.`, {
      fix: "Use a sharp, straight picture of one QR code. Line barcodes, Data Matrix, PDF417, Aztec and Micro QR cannot be read.",
    });
  const text = found.data || new TextDecoder("latin1").decode(new Uint8Array(found.binaryData));
  return { kind: "record", rows: describeContent(text), facts: [`QR version ${found.version}`, "Nothing was opened"] };
};
