import type { EngineFile, Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";
import { run } from "./run";

const context = { signal: new AbortController().signal, progress: () => {} };

const samples = async (): Promise<Sample[]> => {
  const [whole] = await sampleFiles();
  const split = await run({ files: [whole] }, { action: "split", size: 4, unit: "kb" }, context);
  if (split.kind !== "file" || !split.parts) throw new Error("Expected parts");
  const parts: EngineFile[] = split.parts;
  const same = async (output: Output) => {
    if (output.kind !== "file" || output.file.name !== whole.name) throw new Error("Wrong name");
    if ((await output.file.blob.text()) !== (await whole.blob.text())) throw new Error("Different content");
    if (!output.facts.includes("Checksum matches")) throw new Error(output.facts.join());
  };
  const damaged = { name: parts[0].name, blob: new Blob(["x"]) };
  return [
    {
      name: "splits with a checksum list",
      inputs: { files: [whole] },
      options: { size: 4, unit: "kb" },
      expect: (o) => {
        if (o.kind !== "file" || o.parts?.length !== 4) throw new Error(o.facts.join());
      },
    },
    { name: "joins parts in any order and checks them", inputs: { files: [...parts].reverse() }, expect: same },
    { name: "names a damaged part", inputs: { files: [damaged, ...parts.slice(1)] }, error: "invalid_input" },
    { name: "names a missing part", inputs: { files: [parts[0], parts[2]] }, error: "invalid_input" },
    { name: "says when the file already fits", inputs: { files: [whole] }, options: { size: 100 }, error: "invalid_input" },
    { name: "splits one file at a time", inputs: { files: [whole, damaged] }, options: { action: "split" }, error: "invalid_input" },
    { name: "needs files", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
