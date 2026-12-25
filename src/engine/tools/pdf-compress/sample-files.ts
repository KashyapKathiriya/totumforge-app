import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

/** A report saved without any packing, so there is something to gain. */
export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let p = 1; p <= 8; p++) {
    const page = pdf.addPage([595, 842]);
    for (let line = 0; line < 45; line++)
      page.drawText(`Page ${p}, line ${line + 1}: oak boards, glue, clamps and patience.`, { x: 50, y: 790 - line * 16, size: 11, font });
  }
  // Undo the packing that pdf-lib applies while drawing.
  const bytes = await pdf.save({ useObjectStreams: false });
  return [{ name: "workshop-report.pdf", blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" }];
}
