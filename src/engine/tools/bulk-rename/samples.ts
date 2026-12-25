import { unzipSync } from "fflate";
import type { OptionValues, Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  const gives = (name: string, options: OptionValues, ...wanted: string[]): Sample => ({
    name,
    inputs: { files },
    options,
    expect: async (output: Output) => {
      if (output.kind !== "file") throw new Error("Expected a file");
      const found = Object.keys(unzipSync(new Uint8Array(await output.file.blob.arrayBuffer())));
      if (found.join() !== wanted.join()) throw new Error(found.join());
    },
  });
  return [
    gives("numbers them", { pattern: "shed-{n}", digits: 3, list: false }, "shed-001.txt", "shed-002.txt", "shed-003.txt"),
    gives("finds and replaces", { find: " copy", list: false }, "IMG 0412.txt", "IMG 0415.txt", "IMG 0431.txt"),
    gives(
      "uses a regex",
      { find: "IMG (\\d+).*", replace: "photo $1", regex: true, case: "kebab", list: false },
      "photo-0412.txt",
      "photo-0415.txt",
      "photo-0431.txt",
    ),
    gives(
      "adds a date",
      { pattern: "{date} {n}", date: "2026-05-01", digits: 1, list: false },
      "2026-05-01 1.txt",
      "2026-05-01 2.txt",
      "2026-05-01 3.txt",
    ),
    gives("keeps names different", { pattern: "same", list: false }, "same.txt", "same (2).txt", "same (3).txt"),
    gives("adds an undo list", {}, "IMG 0412 copy.txt", "IMG 0415 copy.txt", "IMG 0431.txt", "rename-list.csv"),
    { name: "bad regex", inputs: { files }, options: { find: "(", regex: true }, error: "invalid_input" },
    { name: "risky regex", inputs: { files }, options: { find: "(a+)+$", regex: true }, error: "invalid_input" },
    { name: "unknown tag", inputs: { files }, options: { pattern: "{size}" }, error: "invalid_input" },
    { name: "no files", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
