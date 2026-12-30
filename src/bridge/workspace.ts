/** The workspace engine as the interface uses it: one set of files, kept in this browser. */
import { indexedDbBackend } from "@/engine/workspace/backends";
import { createWorkspace } from "@/engine/workspace/store";

export * from "./workspace-kinds";
export const workspace = createWorkspace(indexedDbBackend());
