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

export interface Backend {
  get(table: Table, key: string): Promise<unknown>;
  all(table: Table): Promise<unknown[]>;
  /** Keys that start with `prefix`. */
  keys(table: Table, prefix: string): Promise<string[]>;
  /** All of them land, or none. */
  write(writes: Write[]): Promise<void>;
}
