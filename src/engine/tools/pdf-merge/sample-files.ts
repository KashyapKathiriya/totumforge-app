import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import type { EngineFile } from "../../core/contract";

/** Builds small PDF files, so trying the tool needs no download. */
export async function makePdf(name: string, pages: string[], password?: string): Promise<EngineFile> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pages.forEach((title, i) => {
    const page = pdf.addPage([420, 595]);
    page.drawText(title, { x: 40, y: 520, size: 22, font });
    page.drawText(`Page ${i + 1} of ${pages.length}`, { x: 40, y: 40, size: 11, font, color: rgb(0.35, 0.35, 0.38) });
    for (let line = 0; line < 9; line++)
      page.drawRectangle({ x: 40, y: 470 - line * 26, width: line % 3 === 2 ? 210 : 340, height: 7, color: rgb(0.88, 0.88, 0.9) });
  });
  if (password) await pdf.encrypt({ userPassword: password, ownerPassword: password });
  const bytes = await pdf.save();
  return { name, blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" };
}

export const sampleFiles = () =>
  Promise.all([
    makePdf("bench-plan.pdf", ["Bench plan", "Cut list", "Assembly"]),
    makePdf("hardware-order.pdf", ["Hardware order"]),
    makePdf("finish-notes.pdf", ["Finish notes", "Drying times"]),
  ]);
