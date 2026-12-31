import type { LucideIcon } from "lucide-react";
import { KINDS, type AppId } from "@/bridge/workspace";
import { APP_LIST } from "./appList";

export interface App {
  id: AppId;
  name: string;
  /** What "create new" calls one of its files. */
  create: string;
  icon: LucideIcon;
  /** What it can start, the usual one first: a kind of file, or a shared document or board. */
  starts: { kind: string; label: string }[];
}

const kinds = (app: AppId) => Object.entries(KINDS).filter(([, kind]) => kind.app === app).map(([kind, { label }]) => ({ kind, label }));

const STARTS: Record<AppId, App["starts"]> = {
  docs: [{ kind: "document", label: "Document" }, ...kinds("docs")],
  sheets: kinds("sheets"),
  slides: kinds("slides"),
  latex: kinds("latex"),
  api: kinds("api"),
  sql: kinds("sql"),
  forms: kinds("forms"),
  vault: kinds("vault"),
  code: kinds("code"),
  books: kinds("books"),
  board: [{ kind: "board", label: "Whiteboard" }, ...kinds("board")],
  diagrams: kinds("diagrams"),
  planner: ["kanban", "gantt", "roadmap", "swot", "eisenhower", "retro"].map((kind) => ({ kind, label: KINDS[kind]!.label })),
};
export const APPS: App[] = APP_LIST.map((app) => ({ ...app, starts: STARTS[app.id] }));
export const appById = (id: AppId) => APPS.find((app) => app.id === id)!;

/** Documents and whiteboards can be shared, and are kept by the collaboration engine. */
export const SHARED = {
  document: { app: "docs" as const, tool: "document-editor", label: "Document" },
  board: { app: "board" as const, tool: "collaborative-whiteboard", label: "Whiteboard" },
};
export type SharedKind = keyof typeof SHARED;
export const isShared = (kind: string): kind is SharedKind => Object.hasOwn(SHARED, kind);
export const EDITORS = [...Object.keys(SHARED), ...Object.keys(KINDS)];
export const toolFor = (kind: string) => (isShared(kind) ? SHARED[kind].tool : KINDS[kind]!.tool);

export const newHref = (kind: string) => `/edit/${kind}#${isShared(kind) ? "new" : "f=new"}`;
export const fileHref = (kind: string, id: string) => `/edit/${kind}#${isShared(kind) ? "d" : "f"}=${id}`;
