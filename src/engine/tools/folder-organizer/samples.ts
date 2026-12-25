import { unzipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import type { Move } from "./plan";
import { sampleFiles } from "./sample-files";

const goes =
  (...wanted: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected a plan");
    const got = (JSON.parse(output.value) as Move[]).map((m) => m.to);
    if (got.join("|") !== wanted.join("|")) throw new Error(got.join("|"));
  };

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "plans by type and keeps names apart",
      inputs: { files },
      expect: goes(
        "Pictures/bench.jpg",
        "Documents/invoice.pdf",
        "Spreadsheets/prices.xlsx",
        "Video/glue-up.mp4",
        "Documents/invoice (2).pdf",
        "Installers/setup.exe",
        "Other/README",
      ),
    },
    {
      name: "plans by month",
      inputs: { files },
      options: { by: "month" },
      expect: goes(
        "2026-03/bench.jpg",
        "2026-03/invoice.pdf",
        "2026-04/prices.xlsx",
        "2026-04/glue-up.mp4",
        "2025-11/invoice.pdf",
        "2026-01/setup.exe",
        "2026-02/README",
      ),
    },
    { name: "keeps subfolders when asked", inputs: { files: [files[4]] }, options: { keep: true }, expect: goes("Documents/old/invoice.pdf") },
    {
      name: "writes a sorted ZIP",
      inputs: { files },
      options: { plan: false, by: "extension" },
      expect: async (output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        const names = Object.keys(unzipSync(new Uint8Array(await output.file.blob.arrayBuffer())));
        if (!names.includes("pdf/invoice (2).pdf") || !names.includes("no extension/README")) throw new Error(names.join());
      },
    },
    { name: "needs files", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
