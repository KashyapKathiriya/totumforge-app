import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => [
  {
    name: "reads details and chapters in order",
    inputs: { files: await sampleFiles() },
    expect: (output: Output) => {
      if (output.kind !== "text") throw new Error("Expected text");
      const book = JSON.parse(output.value) as { details: string[][]; chapters: { title: string; markdown: string }[] };
      if (
        book.details[0][1] !== "The Small Workshop" ||
        book.chapters.map((c) => c.title).join() !== "The bench,The tools" ||
        !book.chapters[0].markdown.includes("*heavy*")
      )
        throw new Error(output.value);
    },
  },
  { name: "rejects another file", inputs: { files: [{ name: "a.epub", blob: new Blob(["text"]) }] }, error: "unsupported_format" },
  { name: "needs a file", inputs: { files: [] }, error: "invalid_input" },
];
export default samples;
