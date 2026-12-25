import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const gives = (value: string) => (output: Output) => {
  if (output.kind !== "text" || output.value !== value) throw new Error(output.kind === "text" ? output.value : "");
};

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  const repeated = [{ name: "a", blob: new Blob(["aaaa"]) }];
  return [
    { name: "finds text", inputs: { files }, options: { search: "Oak" }, expect: gives('{"hits":[27],"length":3}') },
    { name: "ignores case when asked", inputs: { files }, options: { search: "OAK", nocase: true }, expect: gives('{"hits":[27],"length":3}') },
    { name: "finds bytes", inputs: { files }, options: { search: "0x0D 0x0A 00", as: "hex" }, expect: gives('{"hits":[3],"length":3}') },
    { name: "finds overlapping places", inputs: { files: repeated }, options: { search: "aa" }, expect: gives('{"hits":[0,1,2],"length":2}') },
    { name: "rejects half a byte", inputs: { files }, options: { search: "ABC", as: "hex" }, error: "invalid_input" },
    { name: "needs a search", inputs: { files }, error: "invalid_input" },
  ];
};
export default samples;
