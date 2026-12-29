/** Reads one part of a result, for tool samples. */
import { strFromU8, unzipSync } from "fflate";
import type { Output } from "./contract";

export async function partsOf(output: Output) {
  if (output.kind !== "file") throw new Error("Expected a file");
  return unzipSync(new Uint8Array(await output.file.blob.arrayBuffer()));
}

export const inside =
  (part: string, wanted: string[], unwanted: string[] = []) =>
  async (output: Output) => {
    const found = (await partsOf(output))[part];
    if (!found) throw new Error(`No ${part}`);
    const xml = strFromU8(found);
    for (const one of wanted) if (!xml.includes(one)) throw new Error(`Missing ${one} in ${xml}`);
    for (const one of unwanted) if (xml.includes(one)) throw new Error(`${one} is still in ${xml}`);
  };
