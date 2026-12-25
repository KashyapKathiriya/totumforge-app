import type { EngineFile } from "../../core/contract";
import { encodeGif, type GifFrame } from "../../core/gif";

/** A ball that rolls across a bench, drawn pixel by pixel. */
export async function sampleFiles(): Promise<EngineFile[]> {
  const [width, height] = [160, 90];
  const frames: GifFrame[] = Array.from({ length: 10 }, (_, n) => {
    const data = new Uint8ClampedArray(width * height * 4);
    const cx = 20 + n * 13;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const ball = (x - cx) ** 2 + (y - 54) ** 2 <= 196;
        const color = ball ? [242, 64, 31] : y >= 68 ? [138, 90, 52] : [233, 221, 204];
        data.set([...color, 255], (y * width + x) * 4);
      }
    return { data, delay: 100 };
  });
  const blob = new Blob([encodeGif({ width, height, frames, plays: 0 })], { type: "image/gif" });
  return [{ name: "rolling-ball.gif", blob, type: "image/gif" }];
}
