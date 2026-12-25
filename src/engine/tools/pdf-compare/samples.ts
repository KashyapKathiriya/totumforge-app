import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { markChanges } from "./pixels";
import { sampleFiles } from "./sample-files";

const facts =
  (...wanted: string[]) =>
  (output: Output) => {
    if (output.kind !== "diff" || output.facts.join("; ") !== wanted.join("; ")) throw new Error(output.facts.join("; "));
  };

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    { name: "compares the text", inputs: { files }, expect: facts("2 lines added", "2 removed") },
    { name: "says when the text is the same", inputs: { files: [files[0], files[0]] }, expect: facts("The text is the same") },
    {
      name: "notes a different number of pages",
      inputs: { files: [files[0], await makePdf("one.pdf", ["x"])] },
      expect: (o) => {
        if (!o.facts.includes("2 and 1 pages")) throw new Error(o.facts.join());
      },
    },
    {
      name: "marks changed pixels",
      inputs: { files },
      expect: () => {
        const a = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]);
        const b = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]);
        if (markChanges(a, b) !== 1 || b[4] !== 220 || b[0] !== 255) throw new Error(b.join());
      },
    },
    { name: "needs two files", inputs: { files: [files[0]] }, error: "invalid_input" },
    { name: "rejects another kind of file", inputs: { files: [files[0], { name: "a.pdf", blob: new Blob(["no"]) }] }, error: "invalid_input" },
  ];
};
export default samples;
