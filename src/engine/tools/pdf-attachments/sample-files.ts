import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  pdf.addPage([420, 595]).drawText("Order with attachments", { x: 40, y: 520, size: 20, font: await pdf.embedFont(StandardFonts.Helvetica) });
  const text = (value: string) => new TextEncoder().encode(value);
  await pdf.attach(text("item,qty\nOak board,12\nBrass screws,200\n"), "cut-list.csv", { mimeType: "text/csv", description: "Cut list" });
  await pdf.attach(text("Deliver to the side door.\n"), "notes.txt", { mimeType: "text/plain" });
  const bytes = await pdf.save();
  return [{ name: "order.pdf", blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" }];
}
