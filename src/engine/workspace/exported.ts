import type { FileMeta } from "./contract";
import { isKind } from "./kinds";

export interface Exported {
  folders: string[];
  files: (FileMeta & { content: unknown })[];
}

/** Checks a backup's workspace part before anything is written. */
export function readExported(value: unknown): Exported | null {
  const given = value as Partial<Exported> | null;
  if (!given || !Array.isArray(given.files) || !Array.isArray(given.folders)) return null;
  const sound = given.files.every((f) => f && typeof f.id === "string" && typeof f.name === "string" && isKind(f.kind));
  return sound && given.folders.every((f) => typeof f === "string") ? (given as Exported) : null;
}
