import type { Output, Sample } from "../../core/contract";
import { matchRuns, type Area, type Run } from "./find";
import { sampleFiles } from "./sample-files";

const at = (str: string, x: number, y: number): Run => ({ str, transform: [12, 0, 0, 12, x, y], width: str.length * 6, height: 12 });

// Node cannot draw pages, so these check the search and the errors. Removal itself needs a browser.
const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  return [
    {
      name: "finds the places of words",
      inputs: files,
      options: { action: "find", terms: "ada quill\n555-0142" },
      expect: (output: Output) => {
        if (output.kind !== "text") throw new Error("Expected text");
        const areas = JSON.parse(output.value) as Area[];
        // Both lines, at 484 and 448 points above the bottom of a 595 point page.
        if (areas.length !== 2 || areas.some((a) => a.page !== 1 || a.x > 0.1 || a.w < 0.2)) throw new Error(output.value);
        if (!(areas[0].y < (595 - 484) / 595 && areas[0].y + areas[0].h > (595 - 484) / 595)) throw new Error(output.value);
      },
    },
    {
      name: "covers every piece of a word split over runs",
      inputs: files,
      options: { action: "info" },
      expect: () => {
        const runs = [at("Qu", 40, 500), at("ill", 52, 500), at("other", 40, 400)];
        const { hit } = matchRuns(runs, ["Quill"]);
        if ([...hit].sort().join() !== "0,1") throw new Error([...hit].join());
        // A word broken with a hyphen at the end of a line.
        if (matchRuns([at("signed by Qu-", 40, 500), at("ill today", 40, 486)], ["Quill"]).hit.size !== 2) throw new Error("Hyphen");
        // Letters stored out of order are found in their order on the page.
        if (matchRuns([at("ill", 52, 500), at("Qu", 40, 500)], ["quill"]).hit.size !== 2) throw new Error("Order");
      },
    },
    { name: "refuses words that are not there", inputs: files, options: { terms: "Grace" }, error: "invalid_input" },
    { name: "needs something to remove", inputs: files, error: "invalid_input" },
    { name: "rejects a page that does not exist", inputs: files, options: { areas: '[{"page":3,"x":0,"y":0,"w":1,"h":1}]' }, error: "invalid_input" },
    { name: "rejects a broken list", inputs: files, options: { areas: "[{" }, error: "invalid_input" },
    { name: "rejects another kind of file", inputs: { files: [{ name: "a.pdf", blob: new Blob(["hi"]) }] }, error: "invalid_input" },
  ];
};
export default samples;
