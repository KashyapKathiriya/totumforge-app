import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { pdfjs, readPdf } from "../../core/pdfjs";
import { sampleFiles } from "./sample-files";

/** The page size, and whether the words still stand inside the page and read the right way up. */
const fits = (width: number, height: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const { task, pdf } = await readPdf(output.file, "", "");
  try {
    const page = await pdf.getPage(1);
    const view = page.getViewport({ scale: 1 });
    if (Math.abs(view.width - width) > 1 || Math.abs(view.height - height) > 1) throw new Error(`${view.width} by ${view.height}`);
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const [a, , , , x, y] = pdfjs.Util.transform(view.transform, item.transform);
      if (!(a > 0 && x >= 0 && x < width && y > 0 && y <= height)) throw new Error(`${item.str} at ${x}, ${y}, ${a}`);
    }
  } finally {
    await task.destroy();
  }
};

async function turned() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([400, 300]);
  page.setRotation(degrees(90));
  // Written so that it reads upright once the page is turned.
  page.drawText("Upright", { x: 350, y: 40, size: 20, rotate: degrees(90) });
  return { name: "t.pdf", blob: new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>]) };
}

const samples = async (): Promise<Sample[]> => [
  { name: "puts pages on A4", inputs: { files: await sampleFiles() }, expect: fits(595.28, 841.89) },
  { name: "keeps a turned page upright", inputs: { files: [await turned()] }, options: { paper: "letter", margin: 10 }, expect: fits(612, 792) },
];
export default samples;
