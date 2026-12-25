import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

/** A letter with details that should not be shared. */
export async function sampleFiles() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([420, 595]);
  ["Order confirmation", "Customer: Ada Quill", "Phone: 555-0142", "Twelve oak boards, planed.", "Total: 480.00"].forEach((line, i) =>
    page.drawText(line, { x: 40, y: 520 - i * 36, size: i ? 13 : 20, font }),
  );
  const bytes = (await pdf.save()) as Uint8Array<ArrayBuffer>;
  return [{ name: "order.pdf", blob: new Blob([bytes], { type: "application/pdf" }), type: "application/pdf" }];
}
