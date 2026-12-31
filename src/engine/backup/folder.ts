/** What is written to a backup folder, over an interface that a browser folder or a native one can meet. */
export interface Folder {
  list(): Promise<string[]>;
  write(name: string, data: Blob): Promise<void>;
  remove(name: string): Promise<void>;
}

export const KEEP = 10;
const BACKUP = /^totumforge-\d{4}-\d\d-\d\d-\d{6}\.totum$/;

export const backupName = (at: Date) => `totumforge-${at.toISOString().slice(0, 19).replace(/:/g, "").replace("T", "-")}.totum`;

/**
 * Writes a new backup, then drops the oldest beyond ten. The new one is complete before anything is
 * removed, and only files with this app's own names are ever touched.
 */
export async function rotate(folder: Folder, data: Blob, at = new Date()) {
  const name = backupName(at);
  await folder.write(name, data);
  const old = (await folder.list()).filter((found) => BACKUP.test(found)).sort();
  for (const gone of old.slice(0, Math.max(0, old.length - KEEP))) await folder.remove(gone);
  return name;
}

/** Names that are safe on every system, and different for two files of the same name. */
export function mirrorNames(files: { id: string; name: string; extension: string }[]) {
  const taken = new Set<string>();
  return new Map(
    files.map(({ id, name, extension }) => {
      const stem = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 80) || "Untitled";
      let made = `${stem}.${extension}`;
      for (let n = 2; taken.has(made.toLowerCase()); n++) made = `${stem} (${n}).${extension}`;
      taken.add(made.toLowerCase());
      return [id, made] as const;
    }),
  );
}
