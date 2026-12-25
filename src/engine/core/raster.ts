/** Pictures as plain RGBA pixels, for tools whose work is done number by number. */
import type { EngineFile } from "./contract";
import { makeCanvas, openImage } from "./image";

export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Decodes a picture, made smaller first when its longest side is over `maxSide`. */
export async function readRaster(file: EngineFile, maxSide = Infinity): Promise<Raster> {
  const image = await openImage(file);
  const factor = Math.min(1, maxSide / Math.max(image.width, image.height));
  const [width, height] = [Math.max(1, Math.round(image.width * factor)), Math.max(1, Math.round(image.height * factor))];
  const [, context] = makeCanvas(width, height, file.name);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  image.close();
  return { width, height, data: context.getImageData(0, 0, width, height).data };
}

export function rasterCanvas({ width, height, data }: Raster, name: string): OffscreenCanvas {
  const [canvas, context] = makeCanvas(width, height, name);
  const pixels = context.createImageData(width, height);
  pixels.data.set(data);
  context.putImageData(pixels, 0, 0);
  return canvas;
}
