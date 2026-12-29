import { strFromU8, unzipSync } from "fflate";
import type { Sample } from "../../core/contract";
import { partsOf } from "../../core/sample-check";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "writes one document for each row",
      inputs: { files },
      options: { name: "Name" },
      expect: async (output) => {
        const parts = await partsOf(output);
        const xml = strFromU8(unzipSync(parts["Bram.docx"])["word/document.xml"]);
        if (!parts["Ada.docx"] || !xml.includes("Hello Bram") || !xml.includes("Your shelf")) throw new Error(xml);
      },
    },
    { name: "needs both files", inputs: { files: [files[0], files[0]] }, error: "invalid_input" },
    { name: "rejects an unknown column", inputs: { files }, options: { name: "Town" }, error: "invalid_input" },
  ];
};
export default samples;
