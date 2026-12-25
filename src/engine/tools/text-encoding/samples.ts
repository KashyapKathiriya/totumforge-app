import type { OptionValues, Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const input = (bytes: number[]) => ({ files: [{ name: "a.txt", blob: new Blob([new Uint8Array(bytes)]) }] });
const gives = (name: string, bytes: number[], options: OptionValues, wanted: number[], fact?: RegExp): Sample => ({
  name,
  inputs: input(bytes),
  options,
  expect: async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const found = [...new Uint8Array(await output.file.blob.arrayBuffer())];
    if (found.join() !== wanted.join()) throw new Error(found.join());
    if (fact && !fact.test(output.facts.join())) throw new Error(output.facts.join());
  },
});

const samples = async (): Promise<Sample[]> => {
  const old = [...new Uint8Array(await (await sampleFiles())[0].blob.arrayBuffer())];
  const utf8 = [...new TextEncoder().encode("Café, naïve, 12 €\r\n")];
  return [
    gives("detects Windows-1252", old, {}, utf8, /windows-1252 \(a guess\)/),
    gives("and back", utf8, { to: "windows-1252" }, old),
    gives("reads UTF-16", [255, 254, 65, 0, 10, 0], { endings: "crlf" }, [65, 13, 10]),
    gives("writes UTF-16 BE", [65], { to: "utf-16be" }, [254, 255, 0, 65]),
    gives("adds a mark", [65, 13, 10, 66], { to: "utf-8-bom", endings: "lf" }, [239, 187, 191, 65, 10, 66]),
    gives("reads Cyrillic", [0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2], {}, [...new TextEncoder().encode("Привет")], /windows-1251/),
    gives("counts lost characters", utf8, { to: "ascii", endings: "lf" }, [...new TextEncoder().encode("Caf?, na?ve, 12 ?\n")], /3 characters/),
    { name: "binary file", inputs: input([1, 0, 0, 0, 0, 0, 0, 2]), options: { from: "utf-8" }, error: "unsupported_format" },
    { name: "wrong encoding", inputs: input([0xff, 0x41]), options: { from: "utf-8" }, error: "invalid_input" },
  ];
};
export default samples;
