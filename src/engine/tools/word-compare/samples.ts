import type { Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "marks removed and added words",
      inputs: { files },
      expect: async (output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        const html = await output.file.blob.text();
        if (!html.includes("<del>400</del><ins>450</ins>") || output.facts.join() !== "1 word added,1 word removed") throw new Error(html);
      },
    },
    { name: "needs two files", inputs: { files: [files[0]] }, error: "invalid_input" },
  ];
};
export default samples;
