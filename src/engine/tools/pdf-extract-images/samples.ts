import { PDFDocument } from "@cantoo/pdf-lib";
import { unzlibSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { sampleFiles } from "./sample-files";
import { encodePng } from "./png";

const parts = (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return output.parts ?? [output.file];
};
const sizes =
  (...wanted: string[]) =>
  async (output: Output) => {
    const found = await Promise.all(
      parts(output).map(async (part) => {
        const view = new DataView(await part.blob.arrayBuffer());
        return `${view.getUint32(16)}x${view.getUint32(20)}:${view.getUint8(25)}`;
      }),
    );
    if (found.join() !== wanted.join()) throw new Error(found.join());
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  const clear = await PDFDocument.create();
  const half = encodePng(new Uint8Array([255, 0, 0, 128, 0, 255, 0, 255]), 2, 1, 4);
  clear.addPage().drawImage(await clear.embedPng(await half.arrayBuffer()), { x: 0, y: 0 });
  const see = { files: [{ name: "c.pdf", blob: new Blob([(await clear.save()) as Uint8Array<ArrayBuffer>]) }] };
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 20, 0, 40, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);
  const photo = await PDFDocument.create();
  photo.addPage().drawImage(await photo.embedJpg(jpeg), { x: 0, y: 0 });
  const camera = { files: [{ name: "p.pdf", blob: new Blob([(await photo.save()) as Uint8Array<ArrayBuffer>]) }] };
  return [
    { name: "saves both pictures", inputs: files, expect: sizes("240x240:2", "160x160:2") },
    { name: "leaves out small ones", inputs: files, options: { min: 200 }, expect: sizes("240x240:2") },
    {
      name: "keeps transparency and exact colors",
      inputs: see,
      options: { min: 1 },
      expect: async (output) => {
        const bytes = new Uint8Array(await parts(output)[0].blob.arrayBuffer());
        const length = new DataView(bytes.buffer).getUint32(33);
        const rows = unzlibSync(bytes.subarray(41, 41 + length));
        if (rows.join() !== "0,255,0,0,128,0,255,0,255") throw new Error(rows.join());
      },
    },
    {
      name: "saves a JPEG byte for byte",
      inputs: camera,
      options: { min: 1 },
      expect: async (output) => {
        const bytes = new Uint8Array(await parts(output)[0].blob.arrayBuffer());
        if (bytes.join() !== jpeg.join()) throw new Error("Changed");
      },
    },
    { name: "says when there are none", inputs: { files: [await makePdf("a.pdf", ["x"])] }, error: "invalid_input" },
    { name: "says when all are too small", inputs: files, options: { min: 5000 }, error: "invalid_input" },
  ];
};
export default samples;
