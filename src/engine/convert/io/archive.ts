/** Folders packed into one file. */
import { gzipSync, zipSync } from "fflate";
import { openArchive } from "../../core/archive";
import { ToolError, type EngineFile } from "../../core/contract";
import { writeTar } from "../../core/tar-write";
import type { Entry, Settings } from "../hubs";

export async function read(file: EngineFile, settings: Settings): Promise<Entry[]> {
  const { entries } = await openArchive(file.blob, file.name);
  const files: Entry[] = [];
  for (const entry of entries) {
    settings.signal.throwIfAborted();
    if (entry.kind !== "file") continue;
    // A path that climbs out of its folder could overwrite other files when unpacked.
    if (/^([a-z]:|\/)|(^|\/)\.\.(\/|$)/i.test(entry.path.replace(/\\/g, "/"))) {
      settings.notes.add("Unsafe paths left out");
      continue;
    }
    files.push({ path: entry.path, bytes: await entry.read() });
  }
  if (!files.length) throw new ToolError("invalid_input", `${file.name} has no files in it.`, { fix: "Add an archive with files." });
  return files;
}

export function write(entries: Entry[], to: string): Uint8Array<ArrayBuffer> {
  if (to === "zip") return zipSync(Object.fromEntries(entries.map((entry) => [entry.path, entry.bytes]))) as Uint8Array<ArrayBuffer>;
  const tar = writeTar(entries);
  return to === "tar" ? tar : (gzipSync(tar) as Uint8Array<ArrayBuffer>);
}
