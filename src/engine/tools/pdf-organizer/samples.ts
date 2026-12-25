import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";

/** Checks the width of each page, which tells the source files apart, and its turn. */
const gives =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
    const found = pdf.getPages().map((page) => `${Math.round(page.getWidth())}:${page.getRotation().angle}`);
    if (found.join() !== wanted.join()) throw new Error(`Unexpected pages: ${found}`);
  };

const samples = async (): Promise<Sample[]> => {
  const main = await makePdf("a.pdf", ["1", "2", "3"]);
  const narrow = await PDFDocument.create();
  narrow.addPage([200, 300]);
  const other = { name: "b.pdf", blob: new Blob([(await narrow.save()) as Uint8Array<ArrayBuffer>]) };
  const a = "420:0";
  const files = { files: [main] };
  return [
    { name: "keeps every page by default", inputs: files, expect: gives(a, a, a) },
    { name: "reorders and repeats", inputs: files, options: { order: "3, 1, 1" }, expect: gives(a, a, a) },
    { name: "deletes and rotates", inputs: files, options: { delete: "2", rotate: "3", angle: "90" }, expect: gives(a, "420:90") },
    { name: "duplicates", inputs: files, options: { duplicate: "1" }, expect: gives(a, a, a, a) },
    { name: "adds a blank page", inputs: files, options: { blank: "3" }, expect: gives(a, a, a, a) },
    { name: "inserts another file", inputs: { files: [main, other] }, options: { insertAt: 1 }, expect: gives(a, "200:0", a, a) },
    { name: "appends by default", inputs: { files: [main, other] }, expect: gives(a, a, a, "200:0") },
    { name: "refuses an empty result", inputs: files, options: { delete: "1-3" }, error: "invalid_input" },
    { name: "rejects pages that do not exist", inputs: files, options: { order: "9" }, error: "invalid_input" },
    { name: "needs a file", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
