import { unzipSync } from "fflate";
import type { OptionValues, Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const holds =
  (name: string, ...paths: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file" || output.file.name !== name) throw new Error("Wrong file");
    const found = Object.keys(unzipSync(new Uint8Array(await output.file.blob.arrayBuffer())));
    if (found.join() !== paths.join()) throw new Error(found.join());
  };

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  const one = files[2];
  const gives = (name: string, list: typeof files, options: OptionValues, zip: string, ...paths: string[]): Sample => ({
    name,
    inputs: { files: list },
    options,
    expect: holds(zip, ...paths),
  });
  return [
    gives("packs files", files, {}, "files.zip", "cut-list.csv", "notes.md", "hardware.txt"),
    gives("stores without compression", [one], { level: 0, name: "kit.zip" }, "kit.zip", "hardware.txt"),
    gives(
      "puts files in folders",
      [{ ...one, fields: { folder: "parts" } } as (typeof files)[0]],
      { folder: "shelf" },
      "files.zip",
      "shelf/parts/hardware.txt",
    ),
    gives("numbers equal names", [one, one], {}, "files.zip", "hardware.txt", "hardware (2).txt"),
    gives("cannot leave the folder", [{ ...one, name: "../../etc/passwd" }], {}, "files.zip", "etc/passwd"),
    { name: "no files", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
