import type { EngineFile } from "../../core/contract";
import { encodeImage, makeCanvas } from "../../core/image";

/** A small photo with an invented title written into it as XMP. */
export async function sampleFiles(): Promise<EngineFile[]> {
  const [canvas, context] = makeCanvas(640, 420, "photo");
  context.fillStyle = "#d5dedb";
  context.fillRect(0, 0, 640, 420);
  context.fillStyle = "#8a5a34";
  context.fillRect(0, 300, 640, 120);
  const jpeg = new Uint8Array(await (await encodeImage(canvas, "jpeg", 85)).arrayBuffer());
  const xmp = new TextEncoder().encode(
    'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="TotumForge sample"><dc:creator>Asha Rao</dc:creator></rdf:Description></rdf:RDF></x:xmpmeta>',
  );
  const length = xmp.length + 2;
  const bytes = new Uint8Array([...jpeg.subarray(0, 2), 0xff, 0xe1, length >> 8, length & 0xff, ...xmp, ...jpeg.subarray(2)]);
  return [{ name: "photo.jpg", blob: new Blob([bytes], { type: "image/jpeg" }), type: "image/jpeg" }];
}
