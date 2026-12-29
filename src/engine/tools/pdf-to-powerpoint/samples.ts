import { strFromU8, unzipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const samples = async (): Promise<Sample[]> => [
  {
    name: "makes a slide with text boxes and the picture",
    inputs: { files: await sampleFiles() },
    expect: async (output: Output) => {
      if (output.kind !== "file" || !output.file.name.endsWith(".pptx")) throw new Error("Expected slides");
      const parts = unzipSync(new Uint8Array(await output.file.blob.arrayBuffer()));
      const slide = strFromU8(parts["ppt/slides/slide1.xml"]);
      for (const part of ["Workshop report", "<p:pic>", 'b="1"']) if (!slide.includes(part)) throw new Error(`Missing ${part} in ${slide}`);
      if (!parts["ppt/media/image1.png"]) throw new Error("No picture");
    },
  },
];
export default samples;
