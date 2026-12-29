import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const holds =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const text = await output.file.blob.text();
    for (const part of wanted) if (!text.includes(part)) throw new Error(`Missing ${part} in ${text}`);
  };

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    { name: "keeps the heading, table and picture", inputs: { files }, expect: holds("# Workshop report", "| Leg | Oak | 720 |", "data:image/png") },
    { name: "writes HTML", inputs: { files }, options: { to: "html", pictures: false }, expect: holds("<h1>Workshop report</h1>", "<td>Oak</td>") },
  ];
};
export default samples;
