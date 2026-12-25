import { zipSync } from "fflate";
import type { EngineFile, FileOutput } from "./contract";

/** Several results as one download. One result stays as it is. */
export async function packFiles(parts: EngineFile[], name: string, facts: string[]): Promise<FileOutput> {
  if (parts.length === 1) return { kind: "file", file: parts[0], facts };
  const entries = await Promise.all(parts.map(async (part) => [part.name, new Uint8Array(await part.blob.arrayBuffer())] as const));
  // PDFs and pictures are already small, so packing them again only costs time.
  const zip = zipSync(Object.fromEntries(entries), { level: 0 });
  return { kind: "file", file: { name: `${name}.zip`, blob: new Blob([zip], { type: "application/zip" }), type: "application/zip" }, parts, facts };
}
