import { gzipSync, strToU8, unzipSync, zipSync } from "fflate";
import type { OptionValues, Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

/** One TAR entry: a 512-byte header with its checksum, then the data in whole blocks. */
function tarEntry(name: string, data: string, type = "0"): Uint8Array {
  const body = strToU8(data);
  const block = new Uint8Array(512 + Math.ceil(body.length / 512) * 512);
  const put = (text: string, at: number) => block.set(strToU8(text), at);
  put(name, 0);
  put(body.length.toString(8).padStart(11, "0"), 124);
  put(type, 156);
  put("ustar", 257);
  put("00", 263);
  put("        ", 148);
  put(
    `${block
      .subarray(0, 512)
      .reduce((a, b) => a + b, 0)
      .toString(8)
      .padStart(6, "0")}\0 `,
    148,
  );
  block.set(body, 512);
  return block;
}
const tar = (...entries: Uint8Array[]) => new Uint8Array(Buffer.concat([...entries, new Uint8Array(1024)]));
const file = (name: string, bytes: Uint8Array) => ({ files: [{ name, blob: new Blob([bytes as Uint8Array<ArrayBuffer>]) }] });

const paths = async (output: Output) => {
  if (output.kind !== "file") throw new Error(output.kind === "text" ? output.value : output.kind);
  if (!output.parts) return [output.file.name];
  return Object.keys(unzipSync(new Uint8Array(await output.file.blob.arrayBuffer())));
};
const gives = (name: string, inputs: ReturnType<typeof file>, wanted: string[], options: OptionValues = {}): Sample => ({
  name,
  inputs,
  options,
  expect: async (output) => {
    const found = await paths(output);
    if (found.join() !== wanted.join()) throw new Error(found.join());
  },
});

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  const unsafe = tar(tarEntry("../../evil.sh", "x"), tarEntry("/abs/ok.txt", "y"), tarEntry("link", "", "2"));
  // A ZIP whose directory says the file is much smaller than it is.
  const lying = zipSync({ "a.txt": new Uint8Array(10_000) });
  const view = new DataView(lying.buffer);
  for (let i = 0; i < lying.length - 4; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, 10, true);
  return [
    gives("unpacks a ZIP", { files }, ["shed/readme.txt", "shed/cut-list.csv", "shed/drawings/front.svg"]),
    gives("picks files", { files }, ["cut-list.csv"], { only: "*.csv" }),
    {
      name: "lists without unpacking",
      inputs: { files },
      options: { action: "list" },
      expect: (output) => {
        if (output.kind !== "text" || !output.value.includes("shed/drawings/front.svg")) throw new Error("No list");
      },
    },
    gives("cleans paths and skips links", file("a.tar", unsafe), ["evil.sh", "abs/ok.txt"]),
    gives("unpacks TAR.GZ", file("a.tar.gz", gzipSync(tar(tarEntry("a.txt", "hello")))), ["a.txt"]),
    gives("unpacks GZ", file("log.txt.gz", gzipSync(strToU8("hello"))), ["log.txt"]),
    { name: "stops a lying ZIP", inputs: file("bomb.zip", lying), error: "too_large" },
    { name: "stops a bomb", inputs: file("zeros.zip", zipSync({ z: new Uint8Array(60 * 1024 ** 2) }, { level: 9 })), error: "too_large" },
    { name: "rejects other files", inputs: file("a.rar", strToU8("Rar!")), error: "unsupported_format" },
    {
      name: "damaged ZIP",
      inputs: file("a.zip", files[0] ? strToU8("PK\u0003\u0004 and then nothing useful") : new Uint8Array()),
      error: "invalid_input",
    },
    { name: "nothing matches", inputs: { files }, options: { only: "*.doc" }, error: "invalid_input" },
  ];
};
export default samples;
