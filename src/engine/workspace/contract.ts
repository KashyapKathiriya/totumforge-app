/**
 * The workspace engine: the files people make in the apps, with folders, trash, earlier versions and backup.
 * No React and no page here. It works over any {@link Backend}, so another site can use it with its own storage.
 */
export type AppId = "docs" | "sheets" | "slides" | "latex" | "api" | "sql" | "forms" | "vault" | "code" | "books" | "board" | "diagrams" | "planner";

export interface FileMeta {
  id: string;
  /** What kind of content it holds, such as "sheet" or "flowchart". See kinds.ts. */
  kind: string;
  name: string;
  /** Empty for a file that is in no folder. */
  folder: string;
  created: number;
  updated: number;
  /** Bytes of content, about. */
  size: number;
  starred: boolean;
  /** When it was put in the trash. */
  trashed?: number;
  /** Changes with every new content, and not with a name or a folder. Files saved by older versions of the app have none. */
  revision?: string;
}

/** An earlier copy of a file's content. */
export interface Version {
  fileId: string;
  at: number;
  size: number;
}

export type Table = "files" | "content" | "versions" | "meta";

/** One change. A missing value removes the key. */
export interface Write {
  table: Table;
  key: string;
  value?: unknown;
}

/** The file's content changed, or the file went, after the copy that a write was made from was read. */
export class ChangedElsewhere extends Error {
  constructor() {
    super("This file was changed somewhere else.");
  }
}

/** Content kept in one step while a page closes, when there is no time for a normal save. */
export interface Rescue {
  /** Names this one snapshot, so that only a save which holds it removes it. It becomes the revision of the file it is put in. */
  snapshot: string;
  /** Older snapshots from the same page, which this one takes the place of. */
  replaces?: string[];
  id: string;
  kind: string;
  name?: string;
  /** The name that the file had when `name` was read. If they are the same, a newer name is left alone. */
  was?: string;
  content: unknown;
  /** The revisions that this content was made from. Empty when its file was never created. */
  over: (string | undefined)[];
  /** When it was kept. The oldest is put back first. */
  at?: number;
}

/** What must still be true of a stored value, looked at in the same step as the write. */
export interface Guard {
  table: Table;
  key: string;
  holds(value: unknown): boolean;
}

export interface Backend {
  get(table: Table, key: string): Promise<unknown>;
  all(table: Table): Promise<unknown[]>;
  /** Keys that start with `prefix`. */
  keys(table: Table, prefix: string): Promise<string[]>;
  /** All of them land, or none. None do when a guard does not hold, which throws {@link ChangedElsewhere}. */
  write(writes: Write[], guards?: Guard[]): Promise<void>;
}
