import { encode } from "uqr";
import type { EngineFile } from "../../core/contract";
import { encodeImage, makeCanvas } from "../../core/image";

export async function sampleFiles(): Promise<EngineFile[]> {
  const { data, size } = encode("https://example.com/workshop", { border: 4 });
  const [canvas, context] = makeCanvas(size * 10, size * 10, "code");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000000";
  data.forEach((row, y) => row.forEach((dark, x) => dark && context.fillRect(x * 10, y * 10, 10, 10)));
  return [{ name: "qr-code.png", blob: await encodeImage(canvas, "png", 100), type: "image/png" }];
}
