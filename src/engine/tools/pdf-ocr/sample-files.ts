import { PDFDocument } from "@cantoo/pdf-lib";

/** A page that is only a picture of words, like a scan. */
export async function sampleFiles() {
  const canvas = new OffscreenCanvas(1240, 1754);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#1a1a1a";
  context.font = "bold 56px sans-serif";
  context.fillText("Delivery note", 110, 180);
  context.font = "34px sans-serif";
  ["Twelve oak boards, planed on both sides.", "Please store them flat in a dry room.", "Signed by the yard on 4 March."].forEach((line, i) =>
    context.fillText(line, 110, 300 + i * 64),
  );
  const png = await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer();
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(png);
  pdf.addPage([595, 842]).drawImage(image, { x: 0, y: 0, width: 595, height: 842 });
  const bytes = (await pdf.save()) as Uint8Array<ArrayBuffer>;
  return [{ name: "scanned-note.pdf", blob: new Blob([bytes], { type: "application/pdf" }), type: "application/pdf" }];
}
