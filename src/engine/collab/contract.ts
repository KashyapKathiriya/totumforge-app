/**
 * The collaboration engine: shared documents that sync between people without the server reading them.
 * No React and no page here, so another site can use it with its own interface or its own transport.
 */
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";

export type Role = "edit" | "view";
export type AppKind = "document" | "board";
/**
 * "local": not shared. "waiting": shared, but nobody who has the content has answered yet.
 * "unavailable": the relay refused, so work is only saved on this device.
 */
export type Status = "local" | "connecting" | "waiting" | "live" | "offline" | "unavailable";

export interface Person {
  id: number;
  name: string;
  color: string;
  role: Role;
  self: boolean;
}

export interface DocInfo {
  id: string;
  kind: AppKind;
  title: string;
  updated: number;
  role: Role;
  /** The link's secret part. Present only while shared. Never leaves this device except in a link. */
  secret?: string;
  /** False until a joined document has received its content once. */
  synced: boolean;
}

export interface TransportEvents {
  open(): void;
  data(frame: Uint8Array): void;
  /** `refused` means trying again soon will not help. */
  down(refused: boolean): void;
}
export interface Channel {
  send(frame: Uint8Array): void;
  close(): void;
}
/** How sealed frames travel. A transport only moves bytes between everyone in a room. */
export type Transport = (room: string, on: TransportEvents) => Channel;

export interface Session {
  readonly id: string;
  readonly kind: AppKind;
  readonly role: Role;
  readonly doc: Y.Doc;
  readonly awareness: Awareness;
  info(): DocInfo;
  status(): Status;
  /** True once the content is here: always for your own documents. */
  ready(): boolean;
  people(): Person[];
  /** Called when the status, people, title or readiness change. Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
  setPerson(person: { name: string; color: string }): void;
  setTitle(title: string): void;
  /** Starts sharing, if needed, and returns the two link secrets. A viewer only has the view one. */
  share(): Promise<{ edit?: string; view: string }>;
  stopSharing(): Promise<void>;
  /** Drops the connection but keeps the document open. `resume` connects again. */
  pause(): void;
  resume(): void;
  close(): Promise<void>;
}

export interface Collab {
  list(kind?: AppKind): Promise<DocInfo[]>;
  /** Makes a new document, or notes a shared one. Neither opens it, so nothing connects until `open`. */
  create(kind: AppKind, title?: string): Promise<DocInfo>;
  join(kind: AppKind, secret: string): Promise<DocInfo>;
  open(id: string): Promise<Session>;
  rename(id: string, title: string): Promise<void>;
  remove(id: string): Promise<void>;
  eraseAll(): Promise<void>;
}
