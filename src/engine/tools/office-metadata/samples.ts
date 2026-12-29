import { strFromU8 } from "fflate";
import type { Sample } from "../../core/contract";
import { partsOf } from "../../core/sample-check";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => [
  {
    name: "removes the author, comment and tracked deletion",
    inputs: { files: await sampleFiles() },
    expect: async (output) => {
      const parts = await partsOf(output);
      const all = Object.values(parts)
        .map((part) => strFromU8(part))
        .join("");
      for (const gone of ["Sample Author", "Do not send", "was 500", "comments.xml", "commentRange"]) if (all.includes(gone)) throw new Error(`${gone} is still there`);
      if (!all.includes("Final offer") || !all.includes(" is 450")) throw new Error(all);
    },
  },
];
export default samples;
