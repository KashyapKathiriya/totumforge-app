import { PDFDocument } from "@cantoo/pdf-lib";
import type { Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { pdfjs } from "../../core/pdfjs";
import { addTextLayer, embedFont } from "./layer";

/** Writes a text layer on an empty page and reads it back. */
async function layerWorks() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([200, 200]);
  const written = addTextLayer(page, await embedFont(pdf), [{ text: "Oak", box: { x0: 40, y0: 40, x1: 120, y1: 80 } }], 2);
  const task = pdfjs.getDocument({ data: (await pdf.save()).slice(), verbosity: 0 });
  const content = await (await (await task.promise).getPage(1)).getTextContent();
  const item = content.items.find((i) => "str" in i && i.str === "Oak");
  await task.destroy();
  if (written !== 1 || !item || !("transform" in item)) throw new Error("No text");
  // 40 to 120 pixels at scale 2 is 20 to 60 points, so 40 points wide.
  if (Math.abs(item.transform[4] - 20) > 0.5 || Math.abs(item.width - 40) > 0.5) throw new Error(`${item.transform[4]} ${item.width}`);
}

// Node cannot draw pages, so these check the text layer, opening and errors. Reading itself needs a browser.
const samples = async (): Promise<Sample[]> => {
  const plain = await makePdf("a.pdf", ["1"]);
  const other = { name: "a.txt", blob: new Blob(["hi"]) };
  await layerWorks();
  return [
    { name: "asks for a password", inputs: { files: [await makePdf("l.pdf", ["1"], "clamp")] }, error: "password_required" },
    { name: "rejects pages that do not exist", inputs: { files: [plain] }, options: { pages: "7" }, error: "invalid_input" },
    { name: "rejects another kind of file", inputs: { files: [other] }, error: "unsupported_format" },
  ];
};
export default samples;
