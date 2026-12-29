import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { EngineFile } from "./contract";
import { encodePng } from "./png";

/** A one page report with a heading, a paragraph, a table and a picture, for trying the PDF converters. */
export async function makeReport(name = "workshop-report.pdf"): Promise<EngineFile> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([420, 595]);
  page.drawText("Workshop report", { x: 40, y: 530, size: 22, font: bold });
  page.drawText("The bench is finished and the tools are sharp.", { x: 40, y: 495, size: 11, font });
  [
    ["Part", "Wood", "Length"],
    ["Leg", "Oak", "720"],
    ["Rail", "Ash", "540"],
  ].forEach((row, r) => row.forEach((cell, c) => page.drawText(cell, { x: 40 + c * 120, y: 455 - r * 18, size: 11, font: r ? font : bold })));
  // A blue square with a lighter middle.
  const pixels = new Uint8Array(16 * 16 * 3);
  for (let i = 0; i < 256; i++) pixels.set(i % 16 > 3 && i % 16 < 12 && i > 63 && i < 192 ? [147, 197, 253] : [37, 99, 235], i * 3);
  const picture = await pdf.embedPng(encodePng(pixels, 16, 16, 3));
  page.drawImage(picture, { x: 40, y: 300, width: 80, height: 80 });
  const bytes = await pdf.save();
  return { name, blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), type: "application/pdf" };
}
