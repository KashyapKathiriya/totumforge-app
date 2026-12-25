import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { sampleFiles } from "./sample-files";

const gives =
  (...wanted: [string, string][]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const found = await Promise.all((output.parts ?? [output.file]).map(async (p) => [p.name, await p.blob.text()]));
    const right = found.length === wanted.length && wanted.every(([n, start], i) => found[i][0] === n && found[i][1].startsWith(start));
    if (!right) throw new Error(JSON.stringify(found));
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  return [
    {
      name: "lists names and sizes",
      inputs: files,
      expect: (output) => {
        if (output.kind !== "record" || output.rows.length !== 2 || output.rows[0].label !== "1. cut-list.csv")
          throw new Error(JSON.stringify(output));
      },
    },
    { name: "saves all", inputs: files, options: { mode: "save" }, expect: gives(["cut-list.csv", "item,qty"], ["notes.txt", "Deliver"]) },
    { name: "saves one by number", inputs: files, options: { mode: "save", only: "2" }, expect: gives(["notes.txt", "Deliver"]) },
    { name: "saves one by name", inputs: files, options: { mode: "save", only: "Cut-List.csv" }, expect: gives(["cut-list.csv", "item"]) },
    { name: "rejects an unknown one", inputs: files, options: { mode: "save", only: "9" }, error: "invalid_input" },
    { name: "says when there are none", inputs: { files: [await makePdf("a.pdf", ["x"])] }, error: "invalid_input" },
  ];
};
export default samples;
