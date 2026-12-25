import type { EngineFile } from "../../core/contract";
import { encodeImage, makeCanvas } from "../../core/image";

/** Two versions of one drawing with small changes between them. */
export async function sampleFiles(): Promise<EngineFile[]> {
  return Promise.all(
    [false, true].map(async (changed) => {
      const [canvas, context] = makeCanvas(600, 400, "drawing");
      context.fillStyle = "#e9ddcc";
      context.fillRect(0, 0, 600, 400);
      context.fillStyle = "#8a5a34";
      context.fillRect(60, 260, 480, 40);
      context.fillStyle = "#5d7f86";
      context.fillRect(100, changed ? 130 : 140, 90, changed ? 130 : 120);
      context.beginPath();
      context.arc(400, 215, 45, 0, Math.PI * 2);
      context.fillStyle = changed ? "#b4634a" : "#2d474e";
      context.fill();
      return { name: changed ? "after.png" : "before.png", blob: await encodeImage(canvas, "png", 100), type: "image/png" };
    }),
  );
}
