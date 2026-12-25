import type { EngineFile, Output, Sample } from "../../core/contract";

const file = (name: string, text: string | Uint8Array<ArrayBuffer>): EngineFile => ({ name, blob: new Blob([text]) });
const gives =
  (...wanted: [name: string, text: string][]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const found = await Promise.all((output.parts ?? [output.file]).map(async (part) => [part.name, await part.blob.text()]));
    if (JSON.stringify(found) !== JSON.stringify(wanted)) throw new Error(JSON.stringify(found));
  };

const a = file("a.csv", "id,city\n1,York\n2,Hull\n3,York\n");
const b = file("b.csv", "City,id,note\nLeeds,4,new\n");

const samples: Sample[] = [
  {
    name: "splits by rows and repeats the heading",
    inputs: { files: [a] },
    options: { rows: 2 },
    expect: gives(["a part 1.csv", "id,city\n1,York\n2,Hull\n"], ["a part 2.csv", "id,city\n3,York\n"]),
  },
  {
    name: "splits by column",
    inputs: { files: [a] },
    options: { by: "column", column: "city" },
    expect: gives(["a York.csv", "id,city\n1,York\n3,York\n"], ["a Hull.csv", "id,city\n2,Hull\n"]),
  },
  {
    name: "keeps a file under the size whole",
    inputs: { files: [a] },
    options: { by: "size" },
    expect: gives(["a part 1.csv", "id,city\n1,York\n2,Hull\n3,York\n"]),
  },
  {
    name: "splits by size",
    inputs: { files: [file("big.csv", `t\n${"x".repeat(600)}\n${"y".repeat(600)}\n`)] },
    options: { by: "size", size: 1 },
    expect: gives(["big part 1.csv", `t\n${"x".repeat(600)}\n`], ["big part 2.csv", `t\n${"y".repeat(600)}\n`]),
  },
  {
    name: "merges by name",
    inputs: { files: [a, b] },
    options: { mode: "merge" },
    expect: gives(["merged.csv", "id,city,note\n1,York,\n2,Hull,\n3,York,\n4,Leeds,new\n"]),
  },
  {
    name: "merges by position and names the file",
    inputs: { files: [file("x.csv", "a,b\n1,2\n"), file("y.csv", "c,d\n3,4\n")] },
    options: { mode: "merge", match: "position", source: true },
    expect: gives(["merged.csv", "a,b,file\n1,2,x.csv\n3,4,y.csv\n"]),
  },
  { name: "one file cannot merge", inputs: { files: [a] }, options: { mode: "merge" }, error: "invalid_input" },
  { name: "empty file", inputs: { files: [file("e.csv", "")] }, error: "invalid_input" },
  { name: "unknown column", inputs: { files: [a] }, options: { by: "column", column: "nope" }, error: "invalid_input" },
  { name: "not text", inputs: { files: [file("z.csv", new Uint8Array([0, 1, 255]))] }, error: "unsupported_format" },
];
export default samples;
