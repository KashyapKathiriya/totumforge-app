import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { readOutline } from "./outline";
import { sampleFiles } from "./sample-files";

const list = [
  { title: "Wood", page: 1, depth: 0 },
  { title: "Héllo ☺", page: 2, depth: 1 },
  { title: "End", page: 2, depth: 0 },
];

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  return [
    {
      name: "writes nested bookmarks that read back the same",
      inputs: files,
      options: { bookmarks: JSON.stringify(list) },
      expect: async (output: Output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        const back = readOutline(await PDFDocument.load(await output.file.blob.arrayBuffer()));
        if (JSON.stringify(back.list) !== JSON.stringify(list)) throw new Error(JSON.stringify(back));
      },
    },
    {
      name: "finds headings by letter size",
      inputs: files,
      options: { action: "headings" },
      expect: (output: Output) => {
        if (output.kind !== "text") throw new Error("Expected text");
        const got = (JSON.parse(output.value) as { list: typeof list }).list.map((m) => `${m.depth}:${m.title}:${m.page}`).join("|");
        if (got !== "0:Choosing wood:1|1:Hardwoods:1|0:Joints:2|1:Mortise and tenon:2") throw new Error(got);
      },
    },
    {
      name: "reads a file without bookmarks",
      inputs: files,
      options: { action: "read" },
      expect: (o) => {
        if (o.kind !== "text" || o.value !== '{"pages":2,"list":[],"lost":0}') throw new Error(JSON.stringify(o));
      },
    },
    {
      name: "rejects a page that does not exist",
      inputs: files,
      options: { bookmarks: '[{"title":"x","page":5,"depth":0}]' },
      error: "invalid_input",
    },
    { name: "needs a title", inputs: files, options: { bookmarks: '[{"title":" ","page":1,"depth":0}]' }, error: "invalid_input" },
    { name: "rejects a broken list", inputs: files, options: { bookmarks: "{" }, error: "invalid_input" },
  ];
};
export default samples;
