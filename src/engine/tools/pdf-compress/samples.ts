import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { scan } from "./placements";
import { targetSize } from "./images";
import { sampleFiles } from "./sample-files";
import { sharpestFit } from "./target";

const check = (smaller: boolean, pages: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const said = output.facts.join(" ");
  if (said.includes("smaller") !== smaller) throw new Error(said);
  const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
  if (pdf.getPageCount() !== pages) throw new Error("Lost pages");
};

const samples = async (): Promise<Sample[]> => {
  const [loose] = await sampleFiles();
  // Running the tool once leaves nothing more to gain.
  const small = await PDFDocument.create();
  small.addPage();
  const tight = { name: "t.pdf", blob: new Blob([(await small.save()) as Uint8Array<ArrayBuffer>]) };
  return [
    { name: "shrinks a loosely saved file", inputs: { files: [loose] }, expect: check(true, 8) },
    { name: "keeps the original when not smaller", inputs: { files: [tight] }, expect: check(false, 1) },
    {
      name: "says when a size cannot be reached",
      inputs: { files: [loose] },
      options: { by: "size", target: 10 },
      expect: (output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        const missed = output.facts[0].startsWith("Could not get under 10 KB");
        if (missed !== output.file.blob.size > 10 * 1024) throw new Error(output.facts.join(" "));
      },
    },
    {
      name: "picks the sharpest settings that fit",
      inputs: { files: [tight] },
      expect: async () => {
        const sizes = [900, 700, 500, 300, 200, 100, 80, 60];
        const build = async (step: number) => ({ size: sizes[step], step });
        const fit = await sharpestFit(sizes.length, build, 250);
        const none = await sharpestFit(sizes.length, build, 10);
        if (fit.result.step !== 4 || !fit.fits || none.fits || none.result.size !== 60) throw new Error(JSON.stringify([fit, none]));
      },
    },
    { name: "asks for a password", inputs: { files: [await makePdf("l.pdf", ["1"], "clamp")] }, error: "password_required" },
    { name: "rejects another kind of file", inputs: { files: [{ name: "a.txt", blob: new Blob(["hi"]) }] }, error: "unsupported_format" },
    {
      name: "works out picture sizes and positions",
      inputs: { files: [tight] },
      expect: () => {
        const size = targetSize(3000, 2000, { width: 216, height: 144 }, 150).join("x");
        if (size !== "450x300") throw new Error(size);
        if (targetSize(100, 100, { width: 720, height: 720 }, 150)[0] !== 100) throw new Error("Enlarged");
        const seen: string[] = [];
        scan("q (a \\) Do) Tj 10 0 0 10 0 0 cm /Im1 Do BI /W 1 ID xx Do EI Q % Do", (op) => seen.push(op));
        if (seen.join() !== "q,Tj,cm,Do,BI,Q") throw new Error(seen.join());
      },
    },
  ];
};
export default samples;
