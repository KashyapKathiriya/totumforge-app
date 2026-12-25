import { degrees, PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { pageView } from "../../core/pdf-tools";
import { inkBounds } from "./bounds";

const views =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
    const found = pdf.getPages().map((page) => {
      const { width, height } = pageView(page);
      return `${Math.round(width)}x${Math.round(height)}`;
    });
    if (found.join() !== wanted.join()) throw new Error(found.join());
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: [await makePdf("a.pdf", ["1", "2"])] };
  const turned = await PDFDocument.create();
  turned.addPage([400, 600]).setRotation(degrees(90));
  const side = { files: [{ name: "t.pdf", blob: new Blob([(await turned.save()) as Uint8Array<ArrayBuffer>]) }] };
  return [
    { name: "crops the margins", inputs: files, expect: views("363x538", "363x538") },
    { name: "crops what the reader calls the top", inputs: side, options: { top: 50, left: 0, right: 0, bottom: 0 }, expect: views("600x258") },
    { name: "resizes to A4", inputs: files, options: { mode: "size" }, expect: views("595x842", "595x842") },
    { name: "keeps a turned page sideways", inputs: side, options: { mode: "size", size: "letter" }, expect: views("792x612") },
    { name: "takes a page range", inputs: files, options: { mode: "size", size: "a5", pages: "2" }, expect: views("420x595", "420x595") },
    { name: "refuses margins that are too wide", inputs: files, options: { left: 100, right: 100 }, error: "invalid_input" },
    { name: "needs a browser to auto-crop", inputs: files, options: { mode: "auto" }, error: "browser_unsupported" },
    {
      name: "finds the drawn area",
      inputs: files,
      expect: () => {
        const rgba = new Uint8ClampedArray(4 * 4 * 4).fill(255);
        rgba[(1 * 4 + 2) * 4] = 0;
        const box = JSON.stringify(inkBounds(rgba, 4, 4));
        if (box !== '{"left":2,"top":1,"right":3,"bottom":2}') throw new Error(box);
        if (inkBounds(new Uint8ClampedArray(16).fill(255), 2, 2) !== null) throw new Error("Expected nothing");
      },
    },
  ];
};
export default samples;
