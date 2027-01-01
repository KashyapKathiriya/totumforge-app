/** What the interface needs to know about files without opening the store, so that it stays light. */
export type { AppId, FileMeta, Version } from "@/engine/workspace/contract";
export { ChangedElsewhere } from "@/engine/workspace/contract";
export { readExported, type Exported } from "@/engine/workspace/exported";
export { isKind, KINDS, kindOfTool, type Kind } from "@/engine/workspace/kinds";
