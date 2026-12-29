/** What each hub holds. */
import type { Value as DataValue } from "../core/data/value";
import type { Block } from "../core/html-blocks";
import type { Value as Cell } from "../core/xlsx-value";

export interface Sheet {
  name: string;
  rows: Cell[][];
}
export interface Picture {
  /** Without an extension. */
  name: string;
  canvas: OffscreenCanvas;
  /** The file as it came, so that a JPEG can go into a PDF without being saved again. */
  source?: { type: string; blob: Blob };
}
export interface Cue {
  /** Seconds. */
  start: number;
  end: number;
  text: string;
}
/** Longitude, then latitude. */
export type Position = [number, number] | [number, number, number];
export interface Feature {
  kind: "point" | "line" | "polygon";
  /** One position for a point, a path for a line, the outer ring for a polygon. */
  path: Position[];
  properties: Record<string, string>;
}
export interface Entry {
  path: string;
  bytes: Uint8Array<ArrayBuffer>;
}
export interface Hubs {
  document: Block[];
  table: Sheet[];
  data: DataValue;
  image: Picture[];
  cues: Cue[];
  geo: Feature[];
  archive: Entry[];
}

export interface Settings {
  quality: number;
  background: string;
  password: string;
  dpi: number;
  paper: [number, number];
  header: boolean;
  signal: AbortSignal;
  progress: (fraction: number, label?: string) => void;
  /** Short remarks about what was left out or changed. */
  notes: Set<string>;
}
