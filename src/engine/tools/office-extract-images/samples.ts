import type { Sample } from "../../core/contract";
import { makeDocx } from "../../core/sample-docx";
import { partsOf } from "../../core/sample-check";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => [
  {
    name: "saves each picture",
    inputs: { files: await sampleFiles() },
    expect: async (output) => {
      const names = Object.keys(await partsOf(output)).join();
      if (names !== "image1.png,image2.png") throw new Error(names);
    },
  },
  { name: "says when there are none", inputs: { files: [makeDocx("a.docx", ["Words only"])] }, error: "invalid_input" },
];
export default samples;
