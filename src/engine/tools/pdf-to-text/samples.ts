import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";

const has =
  (...wanted: (string | RegExp)[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    for (const part of wanted)
      if (typeof part === "string" ? !output.value.includes(part) : !part.test(output.value)) throw new Error(`Missing ${part} in ${output.value}`);
  };

const save = async (pdf: PDFDocument, name: string) => ({ name, blob: new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>]) });

async function columns() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([600, 800]);
  // Stored row by row, which is not how it is read.
  for (let row = 0; row < 4; row++) {
    page.drawText(`Left column line ${row + 1} of text`, { x: 40, y: 700 - row * 16, size: 12, font });
    page.drawText(`Right column line ${row + 1} of text`, { x: 340, y: 700 - row * 16, size: 12, font });
  }
  return save(pdf, "columns.pdf");
}

async function scan() {
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGP4z8DAwPAfAAcAAf9+CLHQAAAAAElFTkSuQmCC");
  pdf.addPage([200, 100]).drawImage(image, { x: 0, y: 0, width: 200, height: 100 });
  return save(pdf, "scan.pdf");
}

const samples = async (): Promise<Sample[]> => {
  const two = { files: [await makePdf("a.pdf", ["Alpha notes", "Beta notes"])] };
  return [
    { name: "reads both pages", inputs: two, expect: has("--- Page 1 ---", "Alpha notes", "Beta notes", "Page 2 of 2") },
    { name: "takes a range without markers", inputs: two, options: { pages: "2", markers: false }, expect: has(/^Beta notes/) },
    { name: "keeps the stored order", inputs: two, options: { order: "stored" }, expect: has("Alpha notes") },
    { name: "reads one column, then the other", inputs: { files: [await columns()] }, expect: has(/line 4 of text\n\n?Right column line 1/) },
    { name: "notices a scan", inputs: { files: [await scan()] }, error: "invalid_input" },
    {
      name: "opens a locked file",
      inputs: { files: [await makePdf("l.pdf", ["Secret plan"], "clamp")] },
      options: { password: "clamp" },
      expect: has("Secret plan"),
    },
    { name: "asks for a password", inputs: { files: [await makePdf("l.pdf", ["x"], "clamp")] }, error: "password_required" },
    { name: "rejects a damaged file", inputs: { files: [{ name: "d.pdf", blob: new Blob(["%PDF-1.7\nnothing"]) }] }, error: "invalid_input" },
  ];
};
export default samples;
