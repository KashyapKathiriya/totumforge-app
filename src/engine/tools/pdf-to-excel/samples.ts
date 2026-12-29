import { strFromU8, unzipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "writes a table with numbers as numbers",
      inputs: { files },
      expect: async (output: Output) => {
        if (output.kind !== "file" || !output.file.name.endsWith(".xlsx")) throw new Error("Expected a workbook");
        const xml = strFromU8(unzipSync(new Uint8Array(await output.file.blob.arrayBuffer()))["xl/worksheets/sheet1.xml"]);
        for (const part of [">Part<", "<v>720</v>", ">Ash<"]) if (!xml.includes(part)) throw new Error(`Missing ${part} in ${xml}`);
        if (xml.includes("finished")) throw new Error("Took running text");
      },
    },
    {
      name: "writes CSV",
      inputs: { files },
      options: { to: "csv" },
      expect: async (output: Output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        const text = await output.file.blob.text();
        if (!/Leg,Oak,720/.test(text)) throw new Error(text);
      },
    },
    { name: "says when there is no table", inputs: { files: [await makePdf("a.pdf", ["One"])] }, error: "invalid_input" },
  ];
};
export default samples;
