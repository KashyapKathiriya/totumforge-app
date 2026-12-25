import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";
import { run } from "./run";

const context = { signal: new AbortController().signal, progress: () => {} };
const named = (name: string) => (output: Output) => {
  if (output.kind !== "file" || output.file.name !== name) throw new Error(JSON.stringify(output.facts));
};

const samples = async (): Promise<Sample[]> => {
  const [log] = await sampleFiles();
  const packed = async (format: string) => {
    const out = await run({ files: [log] }, { action: "pack", format }, context);
    if (out.kind !== "file") throw new Error("Expected a file");
    return out.file;
  };
  const back = (name: string) => async (output: Output) => {
    named(name)(output);
    if (output.kind === "file" && (await output.file.blob.text()) !== (await log.blob.text())) throw new Error("Different content");
  };
  return [
    { name: "packs with gzip", inputs: { files: [log] }, expect: named("orders.log.gz") },
    { name: "unpacks gzip", inputs: { files: [await packed("gzip")] }, expect: back("orders.log") },
    { name: "unpacks zlib", inputs: { files: [await packed("deflate")] }, expect: back("orders.log") },
    { name: "unpacks raw deflate", inputs: { files: [await packed("deflate-raw")] }, expect: back("orders.log") },
    {
      name: "compares sizes",
      inputs: { files: [log] },
      options: { action: "compare" },
      expect: (o) => {
        if (o.kind !== "record" || o.rows.length !== 5) throw new Error("Rows");
      },
    },
    { name: "packs an empty file", inputs: { files: [{ name: "e", blob: new Blob([]) }] }, expect: named("e.gz") },
    {
      name: "rejects broken data",
      inputs: { files: [{ name: "a.gz", blob: new Blob([new Uint8Array([0x1f, 0x8b, 8, 0, 1, 2])]) }] },
      error: "invalid_input",
    },
  ];
};
export default samples;
