import { Zip, ZipPassThrough } from "fflate";
import type { EngineFile } from "@/bridge";

/**
 * Packs results into one ZIP. They are stored without compressing them again, which keeps this quick,
 * and one file is read at a time, so the page stays responsive.
 */
export async function zipFiles(files: EngineFile[]): Promise<Blob> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let failed: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) failed = error;
    else parts.push(chunk as Uint8Array<ArrayBuffer>);
  });
  for (const { name, blob } of files) {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(new Uint8Array(await blob.arrayBuffer()), true);
  }
  zip.end();
  if (failed) throw failed;
  return new Blob(parts, { type: "application/zip" });
}
