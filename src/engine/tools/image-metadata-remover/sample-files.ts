import type { EngineFile } from "../../core/contract";
import { baseName } from "../../core/files";
import { encodeImage, makeCanvas } from "../../core/image";
import { sampleImages } from "../../core/sample-images";
import { addExif, makeExif } from "./exif";

/** Photos with an invented camera and location in them. */
export async function sampleFiles(): Promise<EngineFile[]> {
  return Promise.all(
    (await sampleImages()).map(async ({ name, blob }) => {
      const image = await createImageBitmap(blob);
      const [canvas, context] = makeCanvas(image.width, image.height, name);
      context.drawImage(image, 0, 0);
      const jpeg = new Uint8Array(await (await encodeImage(canvas, "jpeg", 88)).arrayBuffer());
      return { name: `${baseName(name)}.jpg`, blob: new Blob([addExif(jpeg, makeExif(1))], { type: "image/jpeg" }), type: "image/jpeg" };
    }),
  );
}
