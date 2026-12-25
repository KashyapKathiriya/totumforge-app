import type { EngineFile } from "../../core/contract";
import { encodeImage, makeCanvas } from "../../core/image";

export async function sampleFiles(): Promise<EngineFile[]> {
  const [canvas, context] = makeCanvas(512, 512, "logo");
  context.fillStyle = "#1650ea";
  context.beginPath();
  context.arc(256, 256, 240, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffdc4d";
  context.fillRect(150, 140, 212, 56);
  context.fillRect(228, 140, 56, 240);
  return [{ name: "logo.png", blob: await encodeImage(canvas, "png", 100), type: "image/png" }];
}
