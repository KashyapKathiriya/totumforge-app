import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "finds added, removed, changed and moved files",
      inputs: { files },
      options: { split: 4 },
      expect: (output: Output) => {
        const wanted =
          '{"added":["finish.txt"],"removed":["old-price.txt"],"changed":["plan.txt"],"moved":[["notes/glue.txt","shop/glue.txt"]],"same":1}';
        if (output.kind !== "text" || output.value !== wanted) throw new Error(output.kind === "text" ? output.value : "");
      },
    },
    {
      name: "says when they match",
      inputs: { files: [files[0], files[0]] },
      options: { split: 1 },
      expect: (o) => {
        if (o.facts[0] !== "The folders are the same") throw new Error(o.facts[0]);
      },
    },
    { name: "needs two folders", inputs: { files }, error: "invalid_input" },
    { name: "needs files", inputs: { files: [] }, options: { split: 1 }, error: "invalid_input" },
  ];
};
export default samples;
