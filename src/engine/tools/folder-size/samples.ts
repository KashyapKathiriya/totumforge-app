import type { Output, Sample } from "../../core/contract";
import type { FolderMap } from "./run";
import { sampleFiles } from "./sample-files";
import { squarify } from "./treemap";

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "adds up folders and lists the largest",
      inputs: { files },
      expect: (output: Output) => {
        if (output.kind !== "text") throw new Error("Expected text");
        const map = JSON.parse(output.value) as FolderMap;
        const inside = map.folders[""].map((b) => b.name).join();
        if (inside !== "video,photos,plans,notes.txt" || map.files[0].path !== "video/glue-up.mp4" || map.total !== 11_154_000)
          throw new Error(inside);
      },
    },
    {
      name: "fills the field with boxes in proportion",
      inputs: { files },
      expect: () => {
        const boxes = squarify(
          [6, 6, 4, 3, 2, 2, 1].map((size, i) => ({ name: String(i), size })),
          600,
          400,
        );
        if (boxes.length !== 7 || boxes.some((b) => Math.abs(b.w * b.h - b.size * 10000) > 0.01 || b.x + b.w > 600.001 || b.y + b.h > 400.001))
          throw new Error(JSON.stringify(boxes));
      },
    },
    {
      name: "keeps spreadsheet formulas out of the CSV",
      inputs: { files: [{ name: '=cmd,"x".txt', blob: new Blob(["a"]) }] },
      expect: (o) => {
        if (o.kind !== "text" || !(JSON.parse(o.value) as FolderMap).csv.includes('"\'=cmd,""x"".txt",1')) throw new Error("CSV");
      },
    },
    { name: "needs files", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
