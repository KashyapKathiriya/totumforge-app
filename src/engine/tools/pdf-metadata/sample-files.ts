import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  pdf.addPage([420, 595]).drawText("Quarterly figures", { x: 40, y: 520, size: 22, font: await pdf.embedFont(StandardFonts.Helvetica) });
  pdf.setTitle("Quarterly figures, draft 3");
  pdf.setAuthor("A. Carpenter");
  pdf.setKeywords(["internal", "draft"]);
  pdf.setCreator("Workshop Writer 2");
  pdf.setCreationDate(new Date("2026-03-04T09:30:00Z"));
  pdf.setModificationDate(new Date("2026-03-06T17:05:00Z"));
  const bytes = await pdf.save();
  return [{ name: "figures.pdf", blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" }];
}
