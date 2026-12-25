import { PDFDocument, PDFName, PDFNumber, degrees } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { pdfjs } from "../../core/pdfjs";
import { sampleFiles } from "./sample-files";

const at = { page: 1, x: 0.1, y: 0.1, w: 0.3, h: 0.1, color: "#e11d48" };
const all = [
  { ...at, type: "highlight", color: "#fde047" },
  { ...at, type: "rect" },
  { ...at, type: "ellipse" },
  { ...at, type: "line" },
  { ...at, type: "arrow" },
  {
    ...at,
    type: "ink",
    points: [
      [0.1, 0.1],
      [0.2, 0.2],
    ],
  },
  { ...at, type: "text", text: "Check this" },
  { ...at, type: "note", text: "Ask about the wood ☺" },
];

const has = (kinds: string) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const task = pdfjs.getDocument({ data: new Uint8Array(await output.file.blob.arrayBuffer()), verbosity: 0 });
  const found = await (await (await task.promise).getPage(1)).getAnnotations();
  await task.destroy();
  const got = found.map((a) => a.subtype).join();
  if (got !== kinds) throw new Error(got);
  if (found.some((a) => !a.hasAppearance)) throw new Error("No drawing");
};

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  const turned = await PDFDocument.create();
  turned.addPage([400, 600]).setRotation(degrees(90));
  const sideways = { name: "s.pdf", blob: new Blob([(await turned.save()) as Uint8Array<ArrayBuffer>]) };
  return [
    {
      name: "adds every kind of mark",
      inputs: files,
      options: { marks: JSON.stringify(all) },
      expect: has("Highlight,Square,Circle,Line,Line,Ink,FreeText,Text"),
    },
    {
      name: "places a mark on a turned page",
      inputs: { files: [sideways] },
      options: { marks: JSON.stringify([{ ...at, type: "rect" }]) },
      expect: async (output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
        const annotation = pdf.getPage(0).node.Annots()!.lookup(0) as unknown as import("@cantoo/pdf-lib").PDFDict;
        const rect = (annotation.lookup(PDFName.of("Rect")) as import("@cantoo/pdf-lib").PDFArray).asArray().map((v) => (v as PDFNumber).asNumber());
        // Shown 600 wide and 400 tall, turned right: across the view runs up the page.
        if (Math.abs(rect[1] - 60) > 0.1 || Math.abs(rect[3] - 240) > 0.1 || Math.abs(rect[0] - 40) > 0.1) throw new Error(rect.join());
      },
    },
    { name: "needs a mark", inputs: files, error: "invalid_input" },
    {
      name: "rejects a page that does not exist",
      inputs: files,
      options: { marks: JSON.stringify([{ ...at, page: 9, type: "rect" }]) },
      error: "invalid_input",
    },
    { name: "needs words for a note", inputs: files, options: { marks: JSON.stringify([{ ...at, type: "note" }]) }, error: "invalid_input" },
    { name: "rejects a broken list", inputs: files, options: { marks: "nope" }, error: "invalid_input" },
  ];
};
export default samples;
