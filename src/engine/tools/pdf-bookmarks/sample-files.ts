import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

/** A short manual with headings in two sizes. */
export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const [chapter, part] of [
    ["Choosing wood", "Hardwoods"],
    ["Joints", "Mortise and tenon"],
  ]) {
    const page = pdf.addPage([420, 595]);
    page.drawText(chapter, { x: 40, y: 520, size: 24, font });
    page.drawText(part, { x: 40, y: 470, size: 16, font });
    for (let i = 0; i < 8; i++) page.drawText("Work slowly, check each face and keep the tools sharp.", { x: 40, y: 440 - i * 18, size: 11, font });
  }
  const bytes = (await pdf.save()) as Uint8Array<ArrayBuffer>;
  return [{ name: "manual.pdf", blob: new Blob([bytes], { type: "application/pdf" }), type: "application/pdf" }];
}
