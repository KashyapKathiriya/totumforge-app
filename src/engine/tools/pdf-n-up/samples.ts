import { degrees, PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { readPdf } from "../../core/pdfjs";
import { bookletOrder } from "./order";

/** The page labels on each side, in reading order. */
const sides =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const { task, pdf } = await readPdf(output.file, "", "x");
    const found = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      const words = content.items.flatMap((item) => ("str" in item && /^P\d+$/.test(item.str) ? [item] : []));
      words.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]);
      found.push(words.map((item) => item.str).join(" "));
    }
    await task.destroy();
    if (found.join("|") !== wanted.join("|")) throw new Error(found.join("|"));
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: [await makePdf("a.pdf", ["P1", "P2", "P3", "P4", "P5", "P6"])] };
  const mixed = await PDFDocument.create();
  const first = mixed.addPage([300, 400]);
  first.drawText("P1", { x: 20, y: 20, font: await mixed.embedFont(StandardFonts.Helvetica) });
  first.setRotation(degrees(90));
  mixed.addPage();
  const odd = { files: [{ name: "m.pdf", blob: new Blob([(await mixed.save()) as Uint8Array<ArrayBuffer>]) }] };
  return [
    { name: "puts two on a side", inputs: files, expect: sides("P1 P2", "P3 P4", "P5 P6") },
    { name: "puts four on a side", inputs: files, options: { layout: "4" }, expect: sides("P1 P2 P3 P4", "P5 P6") },
    { name: "puts nine on a side", inputs: files, options: { layout: "9", border: true }, expect: sides("P1 P2 P3 P4 P5 P6") },
    { name: "orders a booklet", inputs: files, options: { layout: "booklet" }, expect: sides("P1", "P2", "P6 P3", "P4 P5") },
    { name: "handles turned and blank pages", inputs: odd, expect: sides("P1") },
    {
      name: "knows the booklet order",
      inputs: files,
      expect: () => {
        const got = bookletOrder(8).join();
        if (got !== "7,0,1,6,5,2,3,4") throw new Error(got);
      },
    },
    { name: "rejects pages that do not exist", inputs: files, options: { pages: "7" }, error: "invalid_input" },
  ];
};
export default samples;
