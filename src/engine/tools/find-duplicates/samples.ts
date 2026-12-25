import type { Output, Sample } from "../../core/contract";
import type { Group } from "./run";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "groups files with the same content",
      inputs: { files },
      expect: (output: Output) => {
        if (output.kind !== "text") throw new Error("Expected text");
        const groups = JSON.parse(output.value) as Group[];
        if (groups.length !== 2 || groups.some((g) => g.paths.length !== 2) || output.value.includes("same-size")) throw new Error(output.value);
      },
    },
    {
      name: "says when all differ",
      inputs: { files: [files[0], files[2]] },
      expect: (o) => {
        if (o.facts[0] !== "No two files are the same") throw new Error(o.facts[0]);
      },
    },
    { name: "needs two files", inputs: { files: [files[0]] }, error: "invalid_input" },
    { name: "needs files", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
