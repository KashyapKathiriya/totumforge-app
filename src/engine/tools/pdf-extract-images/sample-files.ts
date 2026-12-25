import { PDFDocument } from "@cantoo/pdf-lib";
import { encodePng } from "./png";

/** Two colorful squares, drawn from numbers. */
export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([420, 595]);
  for (const [n, size] of [240, 160].entries()) {
    const data = new Uint8Array(size * size * 3);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data.set([(x * 255) / size, (y * 255) / size, n ? 60 : 200], (y * size + x) * 3);
    const image = await pdf.embedPng(await encodePng(data, size, size, 3).arrayBuffer());
    page.drawImage(image, { x: 90, y: 310 - n * 250, width: size, height: size });
  }
  const bytes = await pdf.save();
  return [{ name: "color-study.pdf", blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" }];
}
